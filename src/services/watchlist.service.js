import { postNioxData } from '../store/api';

export default {
  getWatchlist(userId) {
    return postNioxData('/my_watchlist', { user_id: String(userId) });
  },
  addToWatchlist(userId, postId, postType) {
    return postNioxData('/watchlist_add', { user_id: String(userId), post_id: String(postId), post_type: postType });
  },
  removeFromWatchlist(userId, postId, postType) {
    return postNioxData('/watchlist_remove', { user_id: String(userId), post_id: String(postId), post_type: postType });
  }
};