import { postNioxData } from '../store/api';

export default {
  getMasala(page = 1, filter = 'rand') {
    return postNioxData(`/masala?page=${page}`, { filter });
  },

  getMasalaFilter(page = 1, filterData = {}) {
    return postNioxData(`/masala_filter?page=${page}`, filterData);
  },
  
  getMasalaDetails(masalaId) {
    return postNioxData('/masala_details', { masala_id: String(masalaId) });
  },

  getMasalaSeasons(masalaId) {
    return postNioxData('/masala_seasons', { masala_id: String(masalaId) });
  },

  getMasalaEpisodes(userId, seasonId) {
    return postNioxData('/masala_episodes', { user_id: String(userId), season_id: String(seasonId) });
  }
};