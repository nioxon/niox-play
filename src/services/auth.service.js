import apiClient, { postNioxData } from '../store/api';

export default {
  login(phone, otp) {
    return postNioxData('/login', { phone: String(phone), otp: String(otp) });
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