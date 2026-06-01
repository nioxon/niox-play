import { postNioxData } from '@/store/api';

export default {
  appDetails() {
    return postNioxData('/app_details');
  },
  login(credentials) {
    return postNioxData('/login', credentials);
  },
  logout() {
    return postNioxData('/logout');
  },
  forgotPassword(email) {
    return postNioxData('/forgot_password', { email });
  },
  getProfile() {
    return postNioxData('/profile');
  },
  updateProfile(data) {
    return postNioxData('/profile_update', data);
  }
};