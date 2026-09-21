import axios from 'axios';
import apiClient, { postNioxData } from '../store/api';

export default {
  async sendOtp(phone, action = 'login', channel = 'whatsapp') {
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    const channelName = channel === 'sms' ? 'SMS' : 'WhatsApp';
    
    // 1. Direct dispatch via Master API WhatsApp/SMS service
    try {
      const res = await axios.post('https://master-api.nioxon.cloud/api/v1/auth/whatsapp/send-otp', {
        mobile: cleanPhone,
        action,
        channel,
        app_name: 'NioxPlay'
      });
      return {
        Niox_Play_App: [{
          msg: `OTP code dispatched to your ${channelName} (+91 ${cleanPhone}).`,
          success: '1',
          phone: cleanPhone,
          channel,
          ...res.data
        }]
      };
    } catch (err) {
      console.warn('master-api auth/whatsapp/send-otp failed, trying OTT API fallback:', err);
    }

    // 2. Fallback via OTT API /send_otp
    try {
      return await postNioxData('/send_otp', { phone: cleanPhone, mobile: cleanPhone, action, channel });
    } catch (err) {
      console.warn('OTT API /send_otp failed, trying passenger auth fallback:', err);
    }

    // 3. Fallback via Passenger Auth
    try {
      const res = await axios.post('https://master-api.nioxon.cloud/api/v1/passenger/auth/send-otp', {
        mobile: cleanPhone,
        channel
      });
      return {
        Niox_Play_App: [{
          msg: `OTP code dispatched to your ${channelName} (+91 ${cleanPhone}).`,
          success: '1',
          phone: cleanPhone,
          channel,
          ...res.data
        }]
      };
    } catch (err) {
      throw err;
    }
  },
  async login(phone, otp) {
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    
    // 1. Primary OTT API /login
    try {
      const ottRes = await postNioxData('/login', { phone: cleanPhone, otp: String(otp) });
      const item = Array.isArray(ottRes?.Niox_Play_App) ? ottRes.Niox_Play_App[0] : (ottRes?.Niox_Play_App || ottRes);
      if (item && item.success === '1') {
        return ottRes;
      }
    } catch (err) {
      console.warn('OTT API /login failed, attempting master API verify-otp:', err);
    }

    // 2. Direct Fallback to Master API WhatsApp Auth
    try {
      const res = await axios.post('https://master-api.nioxon.cloud/api/v1/auth/whatsapp/verify-otp', {
        mobile: cleanPhone,
        otp: String(otp),
        action: 'login'
      });
      if (res.data && res.data.success) {
        return {
          Niox_Play_App: [{
            success: '1',
            msg: 'Login successfully...',
            token: res.data.token,
            user_id: res.data.user?.id || 1,
            name: res.data.user?.name || `Passenger_${cleanPhone.slice(-4)}`,
            email: res.data.user?.email || `${cleanPhone}@nioxplay.com`,
            phone: cleanPhone,
            ...res.data
          }]
        };
      }
    } catch (err) {
      console.warn('Master API verify-otp failed:', err);
    }

    // Default return or re-throw
    return postNioxData('/login', { phone: cleanPhone, otp: String(otp) });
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
  }
};