import { postNioxData } from '../store/api';

export default {
  getMovieDetails(userId, movieId) {
    return postNioxData('/movies_details', { user_id: String(userId), movie_id: String(movieId) });
  },
  getMovies(page = 1, filter = 'new') {
    return postNioxData(`/movies?page=${page}`, { filter });
  },
  getMoviesFilter(page = 1, filterData = {}) {
    return postNioxData(`/movies_filter?page=${page}`, filterData);
  }
};