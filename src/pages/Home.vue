<script setup>
import { ref, onMounted } from 'vue'
import HeroBanner from '../components/home/HeroBanner.vue'
import ContentRow from '../components/home/ContentRow.vue'
import ContentService from '@/services/ContentService'
import { useAuth } from '@/store/useAuth'
import { resolveMediaUrl, getNioxData } from '@/store/api'

const isLoading = ref(true)
const sliderData = ref([])
const homeSections = ref([])
const { userId } = useAuth()

// Helper to safely resolve image paths to absolute URLs dynamically
const resolveImage = (path) => {
  return resolveMediaUrl(path)
}

const decodeHtml = (html) => {
  if (!html) return '';
  const txt = document.createElement('textarea');
  txt.innerHTML = html;
  return txt.value.replace(/<[^>]*>?/gm, ''); // Strip HTML tags
}

onMounted(async () => {
  try {
    isLoading.value = true
    const [homeRes, masalaRes, langRes, genreRes, heroAdRes, posterAdRes] = await Promise.all([
      ContentService.getHome(1),
      ContentService.getMasala(1),
      ContentService.getLanguages(),
      ContentService.getGenres(),
      getNioxData('/ads', { placement: 'hero_slider' }).catch(() => null),
      getNioxData('/ads', { placement: 'poster' }).catch(() => null)
    ])
    
    // Safely extract Niox_Play_App data from the responses
    const homeData = homeRes?.Niox_Play_App || {}
    const masalaData = masalaRes?.Niox_Play_App || {}
    const langData = langRes?.Niox_Play_App || []
    const genreData = genreRes?.Niox_Play_App || []
    
    // Map the slider data for the HeroBanner
    const sliderList = homeData.slider || homeData.banners || []
    const mappedSliders = sliderList.map(item => {
      const sType = (item.type || item.slider_type || '').toLowerCase()
      const resolvedType = sType.includes('show') || sType.includes('series') ? 'show' : (sType.includes('masala') ? 'masala' : 'movie')
      return {
        id: item.id || item.slider_post_id,
        title: item.title || item.slider_title,
        type: resolvedType,
        image: resolveImage(item.image || item.slider_image),
        image_mobile: resolveImage(item.slider_image_mobile || item.mobile_image || item.image_mobile || item.slider_image_thumb || item.image || item.slider_image),
        quality: item.quality || item.video_access || 'HD',
        rating: item.rating || item.lang_cat_name || 'U/A 16+',
        description: decodeHtml(item.slider_desc || ''),
        trailer: item.slider_video || '',
        year: item.slider_duration || '',
        seasons: item.slider_seasons || '',
        isSponsored: false
      }
    })

    // Ingest sponsored hero sliders if configured in nioxapi / ott-api
    const heroRaw = heroAdRes?.Niox_Play_App !== undefined ? heroAdRes.Niox_Play_App : (heroAdRes?.ads || heroAdRes)
    const heroAdList = Array.isArray(heroRaw)
      ? heroRaw
      : (heroRaw?.ads?.length ? heroRaw.ads : (heroRaw && (heroRaw.image_url || heroRaw.video_url || heroRaw.file_url) ? [heroRaw] : []))

    if (heroAdList.length > 0) {
      const sponsoredHeroSlides = heroAdList
        .filter(ad => ad && (ad.image_url || ad.video_url || ad.file_url))
        .map(ad => ({
          id: `ad-hero-${ad.id}`,
          campaignId: ad.campaign_id || ad.id,
          creativeId: ad.creative_id || ad.id,
          title: ad.title || 'Featured Special',
          type: 'ad',
          image: resolveImage(ad.image_url || ad.file_url || ad.video_url),
          image_mobile: resolveImage(ad.mobile_image_url || ad.thumbnail || ad.image_url || ad.file_url || ad.video_url),
          quality: 'SPONSORED',
          rating: 'Ad',
          description: decodeHtml(ad.description || ''),
          clickUrl: ad.click_url || '',
          ctaText: ad.cta_text || 'Learn More',
          sponsorTag: ad.sponsor_tag || 'Sponsored',
          isSponsored: true
        }))
      mappedSliders.unshift(...sponsoredHeroSlides)
    }
    sliderData.value = mappedSliders

    // Map dynamically generated Home Sections
    const sectionList = homeData.home_sections || homeData.sections || []
    const mappedSections = sectionList.map(section => ({
      id: section.id || section.home_id,
      title: section.title || section.home_title || section.section_name,
      items: (section.data || section.home_content || []).map(video => ({
        id: video.id || video.video_id || video.movie_id || video.show_id,
        title: video.title || video.video_title || video.movie_title || video.show_title,
        image: resolveImage(video.image || video.video_image || video.movie_poster || video.show_poster),
        type: (video.video_type || video.type)?.toLowerCase() === 'shows' ? 'show' : 'movie',
        match: video.match || video.video_access, // Maps to "Free" / "Paid"
        year: video.year || video.movie_duration || video.release_date
      }))
    }))

    // Ingest sponsored poster ads if configured in nioxapi / ott-api
    const posterRaw = posterAdRes?.Niox_Play_App !== undefined ? posterAdRes.Niox_Play_App : (posterAdRes?.ads || posterAdRes)
    const posterAdList = Array.isArray(posterRaw)
      ? posterRaw
      : (posterRaw?.ads?.length ? posterRaw.ads : (posterRaw && (posterRaw.image_url || posterRaw.video_url || posterRaw.file_url) ? [posterRaw] : []))

    if (posterAdList.length > 0) {
      const sponsoredPosters = posterAdList
        .filter(ad => ad && (ad.image_url || ad.video_url || ad.file_url))
        .map(ad => ({
          id: `ad-poster-${ad.id}`,
          campaignId: ad.campaign_id || ad.id,
          creativeId: ad.creative_id || ad.id,
          title: ad.title || 'Partner Promotion',
          image: resolveImage(ad.image_url || ad.file_url || ad.video_url),
          type: 'ad',
          match: ad.sponsor_tag || 'SPONSORED',
          year: ad.cta_text || 'Learn More',
          clickUrl: ad.click_url || '',
          isSponsored: true
        }))

      if (sponsoredPosters.length > 0) {
        mappedSections.splice(Math.min(1, mappedSections.length), 0, {
          id: 'sponsored-spotlight',
          title: 'Featured Partner Spotlight',
          items: sponsoredPosters
        })
      }
    }

    // Extract and prepend Recently Watched
    const recentlyWatchedArray = homeData.recently_watched || []
    if (recentlyWatchedArray.length > 0) {
      mappedSections.unshift({
        id: 'recently-watched',
        title: 'Recently Watched',
        items: recentlyWatchedArray.map(w => ({
          id: w.video_id,
          title: w.video_type || 'Video',
          image: resolveImage(w.video_thumb_image),
          type: w.video_type?.toLowerCase() === 'shows' ? 'show' : 'movie',
          match: 'Resume',
          year: ''
        }))
      })
    }

    // Extract and append Upcoming Movies
    const upcomingMoviesArray = homeData.upcoming_movies || []
    if (upcomingMoviesArray.length > 0) {
      mappedSections.push({
        id: 'upcoming-movies',
        title: 'Upcoming Movies',
        items: upcomingMoviesArray.map(m => ({
          id: m.movie_id || m.id,
          title: m.movie_title || m.title || 'Untitled',
          image: resolveImage(m.movie_poster || m.image),
          type: 'movie',
          match: m.movie_access || 'Upcoming',
          year: m.movie_duration || 'Soon'
        }))
      })
    }

    // Extract and append Upcoming Shows
    const upcomingShowsArray = homeData.upcoming_series || []
    if (upcomingShowsArray.length > 0) {
      mappedSections.push({
        id: 'upcoming-shows',
        title: 'Upcoming Shows',
        items: upcomingShowsArray.map(s => ({
          id: s.show_id || s.id,
          title: s.show_title || s.title || 'Untitled',
          image: resolveImage(s.show_poster || s.image),
          type: 'show',
          match: s.show_access || 'Upcoming',
          year: 'Soon'
        }))
      })
    }

    // Extract and append Masala Shorts
    const masalaArray = Array.isArray(masalaData) ? masalaData : (masalaData.data || masalaData.masala || [])
    if (masalaArray.length > 0) {
      mappedSections.push({
        id: 'masala-shorts',
        title: 'Trending Masala Shorts',
        items: masalaArray.map(m => ({
          id: m.masala_id || m.id || m.video_id || m.movie_id,
          title: m.masala_name || m.masala_title || m.video_title || m.title || m.movie_title || 'Untitled',
          image: resolveImage(m.masala_poster || m.masala_image || m.video_image || m.image || m.movie_poster || m.poster || m.slider_image),
          type: 'masala',
          match: m.views ? `${m.views} Views` : 'Trending',
          year: 'Short'
        }))
      })
    }

    // Extract and append Languages
    const langArray = Array.isArray(langData) ? langData : (langData.data || langData.languages || [])
    if (langArray.length > 0) {
      mappedSections.push({
        id: 'languages',
        title: 'Browse by Language',
        items: langArray.map(l => ({
          id: l.language_id || l.id,
          title: l.language_name || l.name || 'Unknown',
          image: resolveImage(l.language_image || l.image),
          type: 'language',
          match: 'Explore',
          year: 'Language'
        }))
      })
    }

    // Extract and append Genres
    const genreArray = Array.isArray(genreData) ? genreData : (genreData.data || genreData.genres || [])
    if (genreArray.length > 0) {
      mappedSections.push({
        id: 'genres',
        title: 'Browse by Genre',
        items: genreArray.map(g => ({
          id: g.genre_id || g.id,
          title: g.genre_name || g.name || 'Unknown',
          image: resolveImage(g.genre_image || g.image),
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
  <HeroBanner :bannerData="sliderData" :loading="isLoading" />
  
  <!-- Content Rows Section -->
  <div class="px-4 md:px-8 pb-12 space-y-8 md:space-y-12 -mt-6 md:-mt-10 lg:-mt-12 relative z-20">
    <!-- Initial Loading State: Render 4 Mobile-App Skeleton Content Rows -->
    <template v-if="isLoading">
      <ContentRow title="Trending Now" :items="[]" :loading="true" />
      <ContentRow title="Top 10 Blockbusters" :items="[]" :loading="true" :is-top10="true" />
      <ContentRow title="Popular TV Shows" :items="[]" :loading="true" />
      <ContentRow title="Trending Masala Shorts" :items="[]" :loading="true" />
    </template>

    <!-- Loaded Home API Sections -->
    <template v-else>
      <ContentRow 
        v-for="(section, index) in homeSections" 
        :key="section.id" 
        :title="section.title" 
        :items="section.items" 
        :is-top10="section.title && (section.title.toLowerCase().includes('top 10') || section.title.toLowerCase().includes('latest'))"
        :is-continue-watching="section.title && section.title.toLowerCase().includes('recently')"
        :loading="false" 
      />
    </template>
  </div>
</template>

