import { ref, computed } from 'vue';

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

  const logout = () => {
    user.value = null;
    localStorage.removeItem('niox_user');
  };

  return {
    user, isAuthenticated, userId, setUser, logout
  };
};