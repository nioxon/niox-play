import { ref, computed } from 'vue';
import AuthService from '@/services/AuthService';
import authService from '@/services/auth.service';

// A simple global state stored in memory and persisted in localStorage
const readStoredUser = () => {
  try {
    const raw = localStorage.getItem('niox_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!(parsed.token || parsed.user_id || parsed.id || parsed.phone || parsed.mobile)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const user = ref(readStoredUser());

export const useAuth = () => {
  const isAuthenticated = computed(() => Boolean(
    user.value &&
    (user.value.token || user.value.user_id || user.value.id || user.value.phone || user.value.mobile)
  ));
  
  // Extract the user_id (fallback to null if not logged in)
  const userId = computed(() => user.value ? (user.value.user_id || user.value.id) : null);

  const setUser = (userData) => {
    user.value = userData;
    localStorage.setItem('niox_user', JSON.stringify(userData));
  };

  const login = async (email, password) => {
    const response = await AuthService.login({ email, password });
    if (response && response.token) {
      // Merge the auth token into the user payload
      const userData = { ...response.user, token: response.token };
      setUser(userData);
    }
    return response;
  };

  const logout = async () => {
    try {
      await AuthService.logout();
    } finally {
      user.value = null;
      localStorage.removeItem('niox_user');
    }
  };

  const deleteAccount = async (otp) => {
    const currentId = user.value ? (user.value.user_id || user.value.id) : null;
    const currentPhone = user.value?.phone || user.value?.mobile;
    try {
      await authService.deleteAccount(currentId, currentPhone, otp);
    } finally {
      user.value = null;
      localStorage.removeItem('niox_user');
      localStorage.removeItem('niox_token');
      localStorage.removeItem('niox_passenger_id');
      localStorage.removeItem('niox_wallet_cache');
      localStorage.removeItem('niox_watchlist');
      localStorage.removeItem('recently_watched');
    }
  };

  return {
    user, isAuthenticated, userId, setUser, login, logout, deleteAccount
  };
};