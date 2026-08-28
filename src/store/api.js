import axios from 'axios';
import { useToast } from './useToast';

// Define the base URL dynamically via environment variables, falling back to production cloud
// const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://nioxplay.nioxon.cloud/api/v1';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://ott-api.test/api/v1';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  }
});

// Request Interceptor: Attach Bearer Token automatically
apiClient.interceptors.request.use((config) => {
  const storedUser = localStorage.getItem('niox_user');
  if (storedUser) {
    const user = JSON.parse(storedUser);
    if (user && user.token) {
      config.headers.Authorization = `Bearer ${user.token}`;
    }
  }
  return config;
}, (error) => Promise.reject(error));

// Response Interceptor: Handle global errors like 401 Unauthorized
apiClient.interceptors.response.use((response) => {
  return response;
}, (error) => {
  const { showToast } = useToast();
  
  if (error.response) {
    if (error.response.status === 401) {
      localStorage.removeItem('niox_user');
      window.location.href = '/login'; // Redirect unauthenticated users
    } else {
      showToast(error.response.data?.message || 'An API error occurred', 'error');
    }
  } else {
    showToast('Network error, please try again.', 'error');
  }
  
  return Promise.reject(error);
});

/**
 * Helper function to handle the NioxPlay API requests.
 * 
 * @param {string} endpoint - The API endpoint (e.g., '/home')
 * @param {object} payloadObj - The javascript object to be sent
 * @returns {Promise<any>}
 */
export const postNioxData = async (endpoint, payloadObj = {}) => {
  const response = await apiClient.post(endpoint, payloadObj);
  return response.data;
};

export const getNioxData = async (endpoint, params = {}) => {
  const response = await apiClient.get(endpoint, { params });
  return response.data;
};

export default apiClient;