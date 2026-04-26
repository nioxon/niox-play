import { postNioxData } from '../store/api';

export default {
  getShows(page = 1, filter = 'new') {
    return postNioxData(`/shows?page=${page}`, { filter });
  },
  getShowsFilter(page = 1, filterData = {}) {
    return postNioxData(`/shows_filter?page=${page}`, filterData);
  },
  getShowDetails(showId) {
    return postNioxData('/show_details', { show_id: String(showId) });
  },
  getSeasons(showId) {
    return postNioxData('/seasons', { show_id: String(showId) });
  },
  getEpisodes(userId, seasonId) {
    return postNioxData('/episodes', { user_id: String(userId), season_id: String(seasonId) });
  }
};