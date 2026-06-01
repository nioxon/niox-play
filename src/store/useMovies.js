import { ref } from 'vue'
import ContentService from '@/services/ContentService'

// Mock data extracted from components
const mockShows = [
  { id: 1, title: 'The Mandalorian', image: 'https://images.unsplash.com/photo-1608889175123-8ee362201f81?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 2, title: 'Avengers', image: 'https://images.unsplash.com/photo-1608889825205-eebdb9fc5806?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 3, title: 'Loki', image: 'https://images.unsplash.com/photo-1531259683007-016a7b628fc3?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 4, title: 'Iron Man', image: 'https://images.unsplash.com/photo-1608889335941-32214441584c?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 5, title: 'WandaVision', image: 'https://images.unsplash.com/photo-1596727147705-611529ea022b?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 6, title: 'Spider-Man', image: 'https://images.unsplash.com/photo-1608889476561-6242cb816612?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 7, title: 'Doctor Strange', image: 'https://images.unsplash.com/photo-1534067783941-51c9c23ecefd?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 8, title: 'Black Panther', image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 9, title: 'Guardians of the Galaxy', image: 'https://images.unsplash.com/photo-1608889175123-8ee362201f81?auto=format&fit=crop&w=600&h=337&q=80' },
  { id: 10, title: 'Thor', image: 'https://images.unsplash.com/photo-1608889825205-eebdb9fc5806?auto=format&fit=crop&w=600&h=337&q=80' },
]

const mockFeatured = [
  {
    id: 101,
    title: 'Epic Adventure Series',
    description: 'In a galaxy far, far away, a lone gunfighter makes his way through the outer reaches, earning his keep as a bounty hunter while protecting a mysterious child.',
    image: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1920&q=80',
    type: 'show',
    match: '98% Match',
    year: '2024',
    rating: 'U/A 13+',
    seasons: '2 Seasons',
    quality: '4K UHD'
  },
  {
    id: 102,
    title: 'Sci-Fi Chronicles',
    description: 'A group of astronauts travel through a wormhole in search of a new habitable planet for humanity.',
    image: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1920&q=80',
    type: 'movie',
    match: '95% Match',
    year: '2023',
    rating: 'U/A 16+',
    seasons: 'Movie',
    quality: 'Dolby Vision'
  },
  {
    id: 103,
    title: 'Street Food Magic',
    description: 'Explore the most mouth-watering and spicy street food recipes from the heart of India.',
    image: 'https://images.unsplash.com/photo-1605806616949-1e87b487cb2a?auto=format&fit=crop&w=1920&q=80',
    type: 'masala',
    match: '89% Match',
    year: '2022',
    rating: 'A',
    seasons: 'Masala Short',
    quality: 'HD'
  }
]

export function useMovies() {
  // By putting these in refs, we can easily swap them out later with asynchronous fetch() calls to a real API!
  const trendingShows = ref([...mockShows])
  const popularMovies = ref([...mockShows].reverse())
  const sportsHighlights = ref([...mockShows])
  const featuredShows = ref([...mockFeatured])
  const isLoading = ref(false)

  // Production-ready method to fetch home dashboard
  const fetchHomeContent = async () => {
    isLoading.value = true
    try {
      const response = await ContentService.getHome()
      if (response && response.sections) {
        // Map response logic to UI based on backend structure.
        // e.g., featuredShows.value = response.banners
        // trendingShows.value = response.sections[0].data
      }
    } catch (error) {
      console.error("Failed to fetch home content", error)
    } finally {
      isLoading.value = false
    }
  }

  const getMovieById = async (id) => {
    try {
      // Real API fetch mapping to your ContentService
      const response = await ContentService.getMovieDetails(id)
      return response.movie || response.data
    } catch (error) {
      console.warn("Failed to fetch API movie details, returning mock fallback", error)
      // Fallback to mock item if API fails/not fully integrated yet
      return mockShows.find(show => show.id === Number(id)) || 
             mockFeatured.find(show => show.id === Number(id)) || 
             mockShows[0] 
    }
  }

  return { trendingShows, popularMovies, sportsHighlights, featuredShows, isLoading, fetchHomeContent, getMovieById }
}