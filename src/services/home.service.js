import { postNioxData } from '../store/api';

export default {
  /**
   * Fetch the home page data
   * @param {string|number} userId - The ID of the current user
   */
  getHomeData(userId) {
    return postNioxData('/home', { user_id: String(userId) });
  },

  /**
   * Fetch specific home collections
   * @param {string|number} collectionId - The ID of the collection
   */
  getHomeCollections(collectionId) {
    return postNioxData('/home_collections', { id: String(collectionId) });
  },

  // Other catalog endpoints
  getLanguages() {
    return postNioxData('/languages', {});
  },

  getGenres() {
    return postNioxData('/genres', {});
  }
};