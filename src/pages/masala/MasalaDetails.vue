<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ContentRow from '@/components/home/ContentRow.vue'
import MasalaService from '@/services/masala.service'
import { useAuth } from '@/store/useAuth'
import { resolveMediaUrl } from '@/store/api'

const route = useRoute()
const router = useRouter()
const { userId } = useAuth()

const isLoading = ref(true)
const masala = ref({})
const relatedMasala = ref([])
const seasons = ref([])
const episodes = ref([])
const selectedSeason = ref(null)

const decodeHtml = (html) => {
  if (!html) return '';
  const txt = document.createElement('textarea');
  txt.innerHTML = html;
  return txt.value.replace(/<[^>]*>?/gm, ''); // Strip HTML tags
}

const fetchMasalaDetails = async () => {
  isLoading.value = true
  try {
    const id = route.params.id
    const response = await MasalaService.getMasalaDetails(id)
    const data = response?.Niox_Play_App || response?.data || response || {}
    const details = data.masala_details || data.masala || data.video || data
    
    masala.value = {
      id: details.masala_id || details.id || details.video_id || id,
      title: details.masala_name || details.masala_title || details.title || details.video_title || details.movie_title || 'Untitled',
      image: resolveMediaUrl(details.masala_poster || details.masala_image || details.image || details.video_image || details.movie_poster || details.poster || details.slider_image),
      description: decodeHtml(details.masala_info || details.description || details.masala_description),
      views: details.views || 'Trending'
    }

    relatedMasala.value = (details.related_masalas || details.related_masala || details.related_movies || details.related_videos || []).map(m => ({
      id: m.masala_id || m.movie_id || m.video_id || m.id,
      title: m.masala_name || m.masala_title || m.movie_title || m.video_title || m.title || 'Untitled',
      image: resolveMediaUrl(m.masala_poster || m.masala_image || m.movie_poster || m.video_image || m.image || m.poster || m.slider_image),
    }))

    // If season_list is provided in the details response, use it directly!
    if (details.season_list && details.season_list.length > 0) {
      seasons.value = details.season_list.map((s, index) => ({
        id: s.season_id || index + 1,
        name: s.season_name || `Season ${index + 1}`
      }))
      selectedSeason.value = seasons.value[0].id
      await fetchEpisodes()
    } else {
      await fetchSeasons(id)
    }
  } catch (error) {
    console.error('Failed to fetch Masala details:', error)
  } finally {
    isLoading.value = false
  }
}

const fetchSeasons = async (id) => {
  try {
    const response = await MasalaService.getMasalaSeasons(id)
    const data = response?.Niox_Play_App || []
    seasons.value = (Array.isArray(data) ? data : []).map((s, index) => ({
      id: s.season_id || index + 1,
      name: s.season_name || `Season ${index + 1}`
    }))
    if (seasons.value.length > 0) {
      selectedSeason.value = seasons.value[0].id
      await fetchEpisodes()
    }
  } catch (error) {
    console.error('Failed to fetch Masala seasons:', error)
  }
}

const fetchEpisodes = async () => {
  if (!selectedSeason.value) return
  try {
    const response = await MasalaService.getMasalaEpisodes(userId.value || 1, selectedSeason.value)
    const data = response?.Niox_Play_App || []
    episodes.value = (Array.isArray(data) ? data : []).map((ep, index) => ({
      id: ep.episode_id || ep.video_id || index,
      episodeNumber: index + 1,
      title: ep.episode_title || ep.video_title || `Episode ${index + 1}`,
      duration: ep.episode_duration || ep.video_duration || '0m',
      image: resolveMediaUrl(ep.episode_image || ep.video_image) || masala.value.image,
      description: decodeHtml(ep.episode_description || ep.description)
    }))
  } catch (error) {
    console.error('Failed to fetch Masala episodes:', error)
  }
}

onMounted(fetchMasalaDetails)

watch(() => route.params.id, () => {
  fetchMasalaDetails()
  window.scrollTo(0, 0)
})

watch(selectedSeason, fetchEpisodes)
</script>

<template>
  <div class="pb-20 pt-24 md:pt-32 px-4 md:px-12 max-w-[1600px] mx-auto relative z-10">

    <!-- Loading Skeleton -->
    <DetailsSkeleton v-if="isLoading" type="masala" />

    <template v-else>
    
    <!-- Background Glow Effect -->
    <div class="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-3xl h-[500px] bg-orange-600/10 blur-[150px] rounded-full pointer-events-none"></div>

    <!-- Cinematic Blurred Banner background -->
    <div class="absolute top-0 left-0 w-full h-[65vh] opacity-20 md:opacity-30 pointer-events-none overflow-hidden z-0" style="-webkit-mask-image: linear-gradient(to bottom, black 40%, transparent); mask-image: linear-gradient(to bottom, black 40%, transparent);">
      <img v-if="masala.image" :src="masala.image" @error="e => e.target.style.display='none'" class="w-full h-full object-cover blur-3xl scale-110" />
    </div>

    <!-- Masala Info Layout -->
    <div class="flex flex-col md:flex-row gap-8 md:gap-16 items-center md:items-start relative z-10">
      
      <!-- Vertical Poster (9:16 Aspect Ratio) -->
      <div class="relative w-[280px] sm:w-[320px] md:w-[380px] flex-shrink-0 rounded-2xl overflow-hidden shadow-[0_0_50px_rgba(249,115,22,0.3)] group border border-white/10 bg-[#1a1c23]">
        <div class="aspect-[9/16] relative">
          <SkeletonImage 
            :src="masala.image" 
            :alt="masala.title" 
            aspect="shorts"
            custom-class="w-full h-full"
            img-class="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700" 
            rounded="rounded-none"
          >
            <!-- Top Gradient for Header Visibility -->
            <div class="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/60 to-transparent z-10"></div>
            <!-- Bottom Gradient -->
            <div class="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-black/80 to-transparent z-10"></div>
          </SkeletonImage>
        </div>
        
        <!-- Play Overlay -->
        <div class="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center cursor-pointer z-30" @click="episodes.length > 0 ? router.push(`/masala-show/${masala.id}?episode=${episodes[0].id}&season=${selectedSeason}`) : router.push(`/masala-show/${masala.id}`)">
          <div class="bg-gradient-to-br from-orange-500 to-red-600 backdrop-blur-xl rounded-full p-5 md:p-6 shadow-[0_0_30px_rgba(249,115,22,0.8)] text-white hover:scale-110 transition-transform">
             <svg class="w-10 h-10 md:w-12 md:h-12 ml-1" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
           </div>
        </div>
      </div>


      <!-- Metadata -->
      <div class="flex-1 mt-4 md:mt-10 text-center md:text-left">
        <div class="inline-flex items-center space-x-2 bg-orange-500/20 border border-orange-500/30 rounded-full px-4 py-1.5 mb-6 text-orange-400 text-xs font-black uppercase tracking-wider drop-shadow-[0_0_10px_rgba(249,115,22,0.5)]">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z"></path></svg>
          <span>Trending Short</span>
        </div>
        
        <h1 class="text-4xl md:text-6xl lg:text-7xl font-black text-white drop-shadow-2xl mb-4 tracking-tight leading-tight">{{ masala.title }}</h1>
        
        <div class="flex flex-wrap items-center justify-center md:justify-start gap-3 md:gap-4 text-xs md:text-sm font-bold text-gray-400 mb-8 drop-shadow-md">
          <span class="text-white flex items-center hover:text-blue-400 cursor-pointer transition-colors">
            <svg class="w-5 h-5 text-blue-400 mr-1.5" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path></svg>
            @niox_creator
          </span>
          <span class="w-1.5 h-1.5 rounded-full bg-gray-600 hidden sm:block"></span>
          <span class="text-white/90 flex items-center">
            <svg class="w-4 h-4 mr-1.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
            {{ masala.views }} Views
          </span>
          <span class="w-1.5 h-1.5 rounded-full bg-gray-600 hidden sm:block"></span>
          <span class="px-2 py-0.5 bg-white/10 rounded-md text-white/90 border border-white/5 font-mono">1080p</span>
        </div>

        <p class="text-gray-300 text-sm md:text-lg leading-relaxed mb-10 max-w-2xl mx-auto md:mx-0 font-medium">
          {{ masala.description || 'Dive into this bite-sized entertainment! Catch the most viral moments, funny skits, and trending challenges right here.' }}
        </p>

        <!-- Action Buttons -->
        <div class="flex flex-wrap items-center justify-center md:justify-start gap-4">
          <button @click="episodes.length > 0 ? router.push(`/masala-show/${masala.id}?episode=${episodes[0].id}&season=${selectedSeason}`) : router.push(`/masala-show/${masala.id}`)" class="bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-400 hover:to-red-500 text-white px-8 py-3.5 md:py-4 rounded-xl font-black text-sm md:text-lg flex items-center shadow-[0_0_20px_rgba(249,115,22,0.4)] hover:shadow-[0_0_30px_rgba(249,115,22,0.6)] hover:-translate-y-1 transition-all">
            <svg class="w-5 h-5 md:w-6 md:h-6 mr-2" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
            Watch Short
          </button>
          
          <button class="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white p-3.5 md:p-4 rounded-xl transition-all border border-white/10 hover:border-white/30 hover:-translate-y-1 shadow-lg" title="Like">
            <svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"></path></svg>
          </button>
          
          <button class="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white p-3.5 md:p-4 rounded-xl transition-all border border-white/10 hover:border-white/30 hover:-translate-y-1 shadow-lg" title="Share">
            <svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path></svg>
          </button>
        </div>
      </div>
    </div>

    <!-- Episodes Section -->
    <div class="relative z-20 mt-12 md:mt-16" v-if="episodes.length > 0">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl md:text-3xl font-bold text-white flex items-center">
          <span class="text-orange-500 mr-2">|</span> Episodes
        </h2>
        
        <!-- Season Selector -->
        <div class="relative group">
          <select 
            v-model="selectedSeason" 
            class="appearance-none bg-[#1a1c23] hover:bg-[#252830] transition-colors border border-white/10 text-white py-2.5 pl-5 pr-12 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/50 cursor-pointer font-bold text-sm"
          >
            <option v-for="season in seasons" :key="season.id" :value="season.id">
              {{ season.name }}
            </option>
          </select>
          <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"></path></svg>
          </div>
        </div>
      </div>

      <!-- Episode List -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        <div 
          v-for="ep in episodes" 
          :key="ep.id"
          @click="router.push(`/masala-show/${masala.id}?episode=${ep.id}&season=${selectedSeason}`)"
          class="flex flex-col gap-3 p-3 md:p-4 rounded-xl bg-[#1a1c23]/40 hover:bg-[#1a1c23]/90 border border-white/5 hover:border-orange-500/30 transition-all duration-300 cursor-pointer group"
        >
          <!-- Thumbnail -->
          <div class="relative w-full aspect-video flex-shrink-0 rounded-lg overflow-hidden bg-gray-800">
            <SkeletonImage 
              :src="ep.image" 
              :alt="ep.title" 
              aspect="video"
              custom-class="w-full h-full"
              img-class="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500" 
              rounded="rounded-none"
            >
              <div class="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors z-20"></div>
              <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-30">
                <div class="bg-gradient-to-br from-orange-500 to-red-600 backdrop-blur-md rounded-full p-2.5 border border-white/20 shadow-[0_0_20px_rgba(249,115,22,0.6)]">
                  <svg class="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
                </div>
              </div>
              <span class="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] md:text-xs font-bold px-1.5 py-0.5 rounded backdrop-blur-sm z-30">{{ ep.duration }}</span>
            </SkeletonImage>
          </div>

          
          <!-- Info -->
          <div class="flex-1 flex flex-col justify-center">
            <h3 class="text-white font-bold text-sm md:text-base group-hover:text-orange-400 transition-colors">{{ ep.episodeNumber }}. {{ ep.title }}</h3>
            <p class="text-gray-400 text-xs line-clamp-2 mt-1 leading-relaxed">{{ ep.description }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- More Shorts Row -->
    <div class="mt-16 md:mt-24 border-t border-white/5 pt-10 md:pt-12" v-if="relatedMasala.length > 0">
      <!-- Using ContentRow for recommended shorts -->
      <ContentRow title="Recommended Shorts" :items="relatedMasala" route-prefix="/masala/details" watch-prefix="/masala-show" />
    </div>
    </template>
  </div>
</template>