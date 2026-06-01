import { postNioxData } from '@/store/api';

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
  }
};