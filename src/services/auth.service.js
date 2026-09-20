import apiClient, { postNioxData } from '../store/api';

export default {
  sendOtp(phone, action = 'login') {
    const cleanPhone = String(phone).replace(/[^0-9]/g, '').slice(-10);
    return postNioxData('/send_otp', { phone: cleanPhone, mobile: cleanPhone, action });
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