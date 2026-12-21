import axios from 'axios';
import { postNioxData, getNetworkContext, isLocalEdgeOrigin } from '@/store/api';

const getMasterApiBase = () => {
  if (typeof window !== 'undefined') {
    if (isLocalEdgeOrigin()) {
      return `${window.location.origin}/api/v1`;
    }
    const host = window.location.hostname.toLowerCase();
    if (host.includes('nioxplay.com') || host.includes('nioxon.cloud') || host.includes('nioxon.ink')) {
      return 'https://master-api.nioxon.cloud/api/v1';
    }
  }
  const envUrl = import.meta.env.VITE_NIOX_API_URL;
  if (envUrl) return envUrl.replace(/\/+$/, '');
  return 'https://master-api.nioxon.cloud/api/v1';
};

export default {
  getHome(page = 1) {
    return postNioxData('/home', { page });
  },
  getHomeCollections() {
    return postNioxData('/home_collections');
  },
  getMovies(page = 1) {
    return postNioxData('/movies', { page });
  },
  getMoviesByLanguage(langId) {
    return postNioxData('/movies_by_language', { lang_id: langId });
  },
  getMoviesByGenre(genreId) {
    return postNioxData('/movies_by_genre', { genre_id: genreId });
  },
  getMovieDetails(movieId) {
    return postNioxData('/movies_details', { movie_id: movieId });
  },
  getShows(page = 1) {
    return postNioxData('/shows', { page });
  },
  getShowDetails(showId) {
    return postNioxData('/show_details', { show_id: showId });
  },
  getSeasons(showId) {
    return postNioxData('/seasons', { show_id: showId });
  },
  getEpisodes(seasonId) {
    return postNioxData('/episodes', { season_id: seasonId });
  },
  getGlobalSearch(query) {
    return postNioxData('/search', { query });
  },
  getWatchlist() {
    return postNioxData('/my_watchlist');
  },
  addToWatchlist(postId, postType) {
    return postNioxData('/watchlist_add', { post_id: postId, post_type: postType });
  },
  removeFromWatchlist(postId, postType) {
    return postNioxData('/watchlist_remove', { post_id: postId, post_type: postType });
  },
  getMasala(page = 1) {
    return postNioxData('/masala', { page });
  },
  getLanguages() {
    return postNioxData('/languages');
  },
  getGenres() {
    return postNioxData('/genres');
  },

  /**
   * 🎬 Real-time content view recording to Master Cloud API
   * Syncs views, watch duration, and creator yield directly to Admin & Creator panels
   * Strictly attributes content playback to local bus server ONLY when connected to local bus Wi-Fi;
   * otherwise attributes to web online.
   */
  recordStreamView(payload = {}) {
    const netContext = getNetworkContext();
    const enrichedPayload = {
      ...payload,
      delivery_channel: netContext.delivery_channel,
      network_type: netContext.network_type,
      is_local_bus: netContext.is_local_bus,
      bus_id: netContext.bus_id,
      bus_number: netContext.bus_number,
      seat_number: netContext.seat_number,
      platform: netContext.is_local_bus ? 'bus_local_server' : 'web',
    };

    if (!netContext.is_local_bus && !isLocalEdgeOrigin()) {
      try {
        const masterUrl = `${getMasterApiBase()}/content/view`;
        axios.post(masterUrl, enrichedPayload, { skipNetworkToast: true }).catch((err) => {
          console.warn('Master stream view tracking buffered:', err?.message);
        });
      } catch (e) {}
    }

    // Record on active OTT endpoint (local in-bus server or cloud OTT API)
    return postNioxData('/content/view', enrichedPayload).catch(() => {});
  }
};