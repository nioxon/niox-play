import { postNioxData } from '../store/api';

export default {
  searchContent(searchText) {
    return postNioxData('/search', { search_text: String(searchText) });
  }
};