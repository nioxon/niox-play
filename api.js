import axios from 'axios';

// Define the base URL from your Postman collection
const API_BASE_URL = 'https://nioxott.test/api/v1';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  }
});

/**
 * Helper function to handle the NioxPlay API requests.
 * Sending payload as raw JSON.
 * 
 * @param {string} endpoint - The API endpoint (e.g., '/home')
 * @param {object} payloadObj - The javascript object to be sent
 * @returns {Promise<any>}
 */
export const postNioxData = async (endpoint, payloadObj = {}) => {
  const response = await apiClient.post(endpoint, payloadObj);
  return response.data;
};

export default apiClient;