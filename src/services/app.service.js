import { postNioxData } from '../store/api';

export default {
  getAppDetails(userId) {
    // The endpoint requires user_id as seen in the Postman collection
    return postNioxData('/app_details', { user_id: String(userId) });
  }
};