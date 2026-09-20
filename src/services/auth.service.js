import axios from 'axios';
import apiClient, { postNioxData } from '../store/api';

export default {
  async sendOtp(phone, action = 'login') {
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    
    try {
      // 1. Primary endpoint via OTT API
      return await postNioxData('/send_otp', { phone: cleanPhone, mobile: cleanPhone, action });
    } catch (err) {
      console.warn('Primary OTT API /send_otp error, attempting fallback to core WhatsApp service:', err);
      
      // 2. Transparent fallback to master-api WhatsApp Auth endpoint
      try {
        const fallbackRes = await axios.post('https://master-api.nioxon.cloud/api/v1/whatsapp/auth/send-otp', {
          mobile: cleanPhone,
          action,
          app_name: 'NIOX Play'
        });
        return {
          Niox_Play_App: [{
            msg: `OTP code dispatched to your WhatsApp (+91 ${cleanPhone}).`,
            success: '1',
            phone: cleanPhone
          }]
        };
      } catch (fallbackErr) {
        throw err;
      }
    }
  },
  login(phone, otp) {
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    return postNioxData('/login', { phone: cleanPhone, otp: String(otp) });
  },
  signup(name, phone, email) {
    return postNioxData('/signup', { name, phone, email });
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