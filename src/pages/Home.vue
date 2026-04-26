<script setup>
import { ref, onMounted } from 'vue'
import HeroBanner from '../components/home/HeroBanner.vue'
import ContentRow from '../components/home/ContentRow.vue'
import HomeService from '../services/home.service'
import MasalaService from '../services/masala.service'
import { useAuth } from '@/store/useAuth'

const isLoading = ref(true)
const sliderData = ref([])
const homeSections = ref([])
const { userId } = useAuth()

onMounted(async () => {
  try {
    isLoading.value = true
    const [response, masalaResponse, langResponse, genreResponse] = await Promise.all([
      HomeService.getHomeData(userId.value || 1),
      MasalaService.getMasala(1, 'rand'),
      HomeService.getLanguages(),
      HomeService.getGenres()
    ])
    const appData = response?.Niox_Play_App || {}
    
    // Map the slider data for the HeroBanner
    sliderData.value = (appData.slider || []).map(item => ({
      id: item.slider_post_id,
      title: item.slider_title,
      type: item.slider_type?.toLowerCase() === 'shows' ? 'show' : 'movie',
      image: item.slider_image,
      quality: item.video_access,
      rating: item.lang_cat_name || 'U/A 16+',
      description: '' // Backend currently doesn't provide a description for the slider
    }))

    // Map dynamically generated Home Sections
    const mappedSections = (appData.home_sections || []).map(section => ({
      id: section.home_id,
      title: section.home_title,
      items: (section.home_content || []).map(video => ({
        id: video.video_id,
        title: video.video_title,
        image: video.video_image,
        type: video.video_type?.toLowerCase() === 'shows' ? 'show' : 'movie',
        match: video.video_access, // Maps to "Free" / "Paid"
        year: video.movie_duration // Maps to duration or year
      }))
    }))

    // Optionally append upcoming movies as its own section
    if (appData.upcoming_movies?.length > 0) {
      mappedSections.push({
        id: 'upcoming-movies',
        title: 'Upcoming Movies',
        items: appData.upcoming_movies.map(video => ({
          id: video.movie_id,
          title: video.movie_title,
          image: video.movie_poster,
          type: 'movie',
          match: video.movie_access,
          year: video.movie_duration
        }))
      })
    }

    // Optionally append upcoming series as its own section
    if (appData.upcoming_series?.length > 0) {
      mappedSections.push({
        id: 'upcoming-series',
        title: 'Upcoming Series',
        items: appData.upcoming_series.map(video => ({
          id: video.show_id,
          title: video.show_title,
          image: video.show_poster,
          type: 'show',
          match: video.show_access
        }))
      })
    }

    // Extract and append Masala Shorts
    const masalaData = masalaResponse?.Niox_Play_App || masalaResponse?.data || masalaResponse || {}
    const masalaArray = Array.isArray(masalaData) ? masalaData : (masalaData.masala || masalaData.masala_list || masalaData.videos || masalaData.data || [])
    
    if (masalaArray.length > 0) {
      mappedSections.push({
        id: 'masala-shorts',
        title: 'Trending Masala Shorts',
        items: masalaArray.map(m => ({
          id: m.masala_id || m.id || m.video_id || m.movie_id,
          title: m.masala_name || m.masala_title || m.video_title || m.title || m.movie_title || 'Untitled',
          image: m.masala_poster || m.masala_image || m.video_image || m.image || m.movie_poster || m.poster || m.slider_image || 'https://nioxott.test/admin_assets/images/placeholder.png',
          type: 'masala',
          match: m.views ? `${m.views} Views` : 'Trending',
          year: 'Short'
        }))
      })
    }

    // Extract and append Languages
    const langData = langResponse?.Niox_Play_App || langResponse?.data || langResponse || {}
    const langArray = Array.isArray(langData) ? langData : (langData.languages || langData.data || [])
    
    if (langArray.length > 0) {
      mappedSections.push({
        id: 'languages',
        title: 'Browse by Language',
        items: langArray.map(l => ({
          id: l.language_id || l.id,
          title: l.language_name || l.name || 'Unknown',
          image: l.language_image || l.image || 'https://nioxott.test/admin_assets/images/placeholder.png',
          type: 'language',
          match: 'Explore',
          year: 'Language'
        }))
      })
    }

    // Extract and append Genres
    const genreData = genreResponse?.Niox_Play_App || genreResponse?.data || genreResponse || {}
    const genreArray = Array.isArray(genreData) ? genreData : (genreData.genres || genreData.data || [])
    
    if (genreArray.length > 0) {
      mappedSections.push({
        id: 'genres',
        title: 'Browse by Genre',
        items: genreArray.map(g => ({
          id: g.genre_id || g.id,
          title: g.genre_name || g.name || 'Unknown',
          image: g.genre_image || g.image || 'https://nioxott.test/admin_assets/images/placeholder.png',
          type: 'genre',
          match: 'Explore',
          year: 'Genre'
        }))
      })
    }

    homeSections.value = mappedSections

  } catch (error) {
    console.error('Failed to fetch home data:', error)
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <!-- Pass dynamic slider data to HeroBanner -->
  <HeroBanner v-if="sliderData.length > 0 || isLoading" :bannerData="sliderData" :loading="isLoading" />
  
  <!-- Content Rows Section -->
  <div class="px-4 md:px-8 pb-12 space-y-8 md:space-y-12 -mt-6 md:-mt-10 lg:-mt-12 relative z-20">
    <!-- Dynamically loop through available home API sections -->
    <ContentRow 
      v-for="(section, index) in homeSections" 
      :key="section.id" 
      :title="section.title" 
      :items="section.items" 
      :is-top10="section.title && (section.title.toLowerCase().includes('top 10') || section.title.toLowerCase().includes('latest'))"
      :is-continue-watching="section.title && section.title.toLowerCase().includes('recently')"
      :loading="isLoading" 
    />
  </div>
</template>
