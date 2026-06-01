import { ref, computed } from 'vue';
import AuthService from '@/services/AuthService';

// A simple global state stored in memory and persisted in localStorage
const user = ref(JSON.parse(localStorage.getItem('niox_user')) || null);

export const useAuth = () => {
  const isAuthenticated = computed(() => !!user.value);
  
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

  return {
    user, isAuthenticated, userId, setUser, login, logout
  };
};