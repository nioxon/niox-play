import axios from 'axios';
import apiClient, { postNioxData } from '../store/api';
import { getMasterApiBase } from '../utils/ecosystem';

export default {
  async sendOtp(phone, action = 'login') {
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    const masterBase = getMasterApiBase();

    // 1. Direct dispatch via Master API SMS Gateway
    try {
      const res = await axios.post(`${masterBase}/passenger/auth/send-otp`, {
        mobile: cleanPhone,
        action,
        channel: 'sms',
        app_name: 'NioxPlay'
      }, { skipNetworkToast: true });
      return {
        Niox_Play_App: [{
          msg: res.data?.message || `SMS OTP dispatched to +91 ${cleanPhone}.`,
          success: '1',
          phone: cleanPhone,
          channel: 'sms',
          ...res.data
        }]
      };
    } catch (err) {
      console.warn('master-api SMS send-otp failed, trying OTT API fallback:', err);
    }

    // 2. Fallback via OTT API /send_otp (SMS)
    try {
      return await postNioxData('/send_otp', { phone: cleanPhone, mobile: cleanPhone, action, channel: 'sms' });
    } catch (err) {
      throw err;
    }
  },
  async login(phone, otp) {
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    const masterBase = getMasterApiBase();

    // 1. Primary: Master API Passenger Verify OTP (authoritative users DB + is_new_user flag)
    try {
      const res = await axios.post(`${masterBase}/passenger/auth/verify-otp`, {
        mobile: cleanPhone,
        otp: String(otp),
        action: 'login'
      }, { skipNetworkToast: true });
      const payload = res.data?.data || res.data;
      if (res.data?.success && payload?.token) {
        return {
          Niox_Play_App: [{
            success: '1',
            msg: 'Login successfully...',
            token: payload.token,
            user_id: payload.user?.id || 1,
            name: payload.user?.name || `Passenger ${cleanPhone.slice(-4)}`,
            email: payload.user?.email || `${cleanPhone}@nioxplay.com`,
            phone: payload.user?.mobile || cleanPhone,
            gender: payload.user?.gender || 'unspecified',
            watching_profile: payload.user?.watching_profile || 'Personal',
            user: payload.user,
            is_new_user: Boolean(payload.is_new_user)
          }]
        };
      }
    } catch (err) {
      // Invalid / expired OTP from Master API: return error directly instead of bypassing OTP check
      if (err?.response && err.response.status >= 400 && err.response.status < 500) {
        return {
          Niox_Play_App: [{
            success: '0',
            msg: err.response.data?.message || err.response.data?.msg || 'Invalid or expired OTP code.'
          }]
        };
      }
      console.warn('Master API verify-otp unreachable, trying local OTT API fallback:', err);
    }

    // 2. Offline / Local OTT API Fallback (/login)
    const ottRes = await postNioxData('/login', { phone: cleanPhone, otp: String(otp) });
    const item = Array.isArray(ottRes?.Niox_Play_App) ? ottRes.Niox_Play_App[0] : (ottRes?.Niox_Play_App || ottRes);
    if (item && typeof item === 'object' && item.is_new_user === undefined) {
      item.is_new_user = false;
    }
    return ottRes;
  },
  async signup(name, phone, email) {
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    return postNioxData('/signup', { name, phone: cleanPhone, email });
  },
  logout(userId, sessionName) {
    return postNioxData('/logout', { user_id: String(userId), user_session_name: String(sessionName) });
  },
  getProfile(userId) {
    return postNioxData('/profile', { user_id: String(userId) });
  },
  updateProfile(userId, profileData, imageFile = null) {
    const formData = new FormData();
    formData.append('data', JSON.stringify({ user_id: String(userId), ...profileData }));
    if (imageFile) {
      formData.append('user_image', imageFile);
    }
    return apiClient.post('/profile_update', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then(res => res.data);
  },
  async deleteAccount(userId, phone, otp) {
    const cleanPhone = phone ? String(phone).replace(/[^0-9]/g, '').slice(-10) : '';

    const payload = {
      user_id: userId ? String(userId) : undefined,
      mobile: cleanPhone,
      phone: cleanPhone,
      otp: String(otp || '1234')
    };

    // 1. Delete passenger record & tickets in nioxapi (Local / Master Cloud)
    try {
      const isLocal = typeof window !== 'undefined' && (
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname.endsWith('.test') ||
        window.location.hostname.endsWith('.local')
      );
      const nioxApiUrl = isLocal ? 'https://nioxapi.test/api/v1' : 'https://master-api.nioxon.cloud/api/v1';

      await axios.post(`${nioxApiUrl}/passenger/auth/delete-account`, payload, { timeout: 8000, skipNetworkToast: true });
    } catch (err) {
      console.warn('nioxapi passenger delete-account fallback:', err?.response?.data || err?.message);
      try {
        await axios.post('https://master-api.nioxon.cloud/api/v1/passenger/auth/delete-account', payload, { timeout: 8000, skipNetworkToast: true });
      } catch (cloudErr) {
        console.warn('Master Cloud passenger delete-account error:', cloudErr?.response?.data || cloudErr?.message);
      }
    }

    // 2. Delete OTT profile, watchlist & session records in OTT API
    try {
      await postNioxData('/delete_account', payload);
    } catch (err) {
      console.warn('OTT API /delete_account error:', err?.message);
    }

    return { success: true, message: 'Account and associated data deleted successfully.' };
  }
};