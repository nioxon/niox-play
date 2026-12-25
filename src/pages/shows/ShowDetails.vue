<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ContentRow from '@/components/home/ContentRow.vue'
import ShowService from '@/services/show.service'
import WatchlistService from '@/services/watchlist.service'
import { useAuth } from '@/store/useAuth'
import { resolveMediaUrl } from '@/store/api'

const route = useRoute()
const router = useRouter()
const { userId } = useAuth()

const show = ref({})
const relatedShows = ref([])
const seasons = ref([])
const episodes = ref([])
const selectedSeason = ref(null)
const isLoading = ref(true)
const isWatchlistLoading = ref(false)

const decodeHtml = (html) => {
  if (!html) return '';
  const txt = document.createElement('textarea');
  txt.innerHTML = html;
  return txt.value.replace(/<[^>]*>?/gm, ''); // Strip HTML tags
}

const fetchShowDetails = async () => {
  isLoading.value = true
  try {
    const id = route.params.id
    const response = await ShowService.getShowDetails(id)
    const data = response?.Niox_Play_App || {}
    
    show.value = {
      id: data.show_id || data.id || id,
      slug: data.show_slug || data.slug || '',
      title: data.show_name || data.show_title || data.title || '',
      image: resolveMediaUrl(data.show_image || data.show_poster || data.image),
      description: decodeHtml(data.description || data.show_description),
      year: data.release_date ? data.release_date.split(' ').pop() : '',
      match: data.show_access,
      rating: data.content_rating || 'U/A 16+',
      quality: '4K UHD',
      trailer: data.shows_trailer_url,
      inWatchlist: data.in_watchlist === true || data.in_watchlist === 'true'
    }

    relatedShows.value = (data.related_shows || []).map(s => ({
      id: s.show_id,
      slug: s.show_slug || s.slug || '',
      title: s.show_name || s.show_title || s.title || '',
      image: resolveMediaUrl(s.show_poster || s.show_image),
      match: s.show_access
    }))

    await fetchSeasons(id)

    if (show.value.slug && String(id) !== String(show.value.slug)) {
      router.replace(`/shows/details/${show.value.slug}`)
    }
  } catch (error) {
    console.error('Failed to fetch Show details:', error)
  } finally {
    isLoading.value = false
  }
}

const fetchSeasons = async (id) => {
  try {
    const response = await ShowService.getSeasons(id)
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
    console.error('Failed to fetch Show seasons:', error)
  }
}

const fetchEpisodes = async () => {
  if (!selectedSeason.value) return
  try {
    const response = await ShowService.getEpisodes(userId.value || 1, selectedSeason.value)
    const data = response?.Niox_Play_App || []
    episodes.value = (Array.isArray(data) ? data : []).map((ep, index) => ({
      id: ep.episode_id || ep.video_id || index,
      slug: ep.slug || ep.episode_slug || ep.video_slug || '',
      episodeNumber: index + 1,
      title: ep.episode_title || ep.video_title || `Episode ${index + 1}`,
      duration: ep.episode_duration || ep.video_duration || '45m',
      image: resolveMediaUrl(ep.episode_image || ep.video_image) || show.value.image,
      description: decodeHtml(ep.episode_description || ep.description)
    }))
  } catch (error) {
    console.error('Failed to fetch Show episodes:', error)
  }
}

const toggleWatchlist = async () => {
  if (!userId.value) {
    router.push('/login')
    return
  }
  if (isWatchlistLoading.value) return
  isWatchlistLoading.value = true
  try {
    if (show.value.inWatchlist) {
      await WatchlistService.removeFromWatchlist(userId.value, show.value.id, 'Shows')
      show.value.inWatchlist = false
    } else {
      await WatchlistService.addToWatchlist(userId.value, show.value.id, 'Shows')
      show.value.inWatchlist = true
    }
  } catch (error) {
    if (error.response?.status === 401) {
      router.push('/login')
    }
    console.error('Failed to update watchlist:', error)
  } finally {
    isWatchlistLoading.value = false
  }
}

onMounted(fetchShowDetails)

watch(() => route.params.id, () => {
  fetchShowDetails()
  window.scrollTo(0, 0)
})

watch(selectedSeason, fetchEpisodes)
</script>

<template>
  <div class="pb-20">
    <!-- Cinematic Details Skeleton while loading -->
    <DetailsSkeleton v-if="isLoading" type="show" />
    
    <template v-else>
    <!-- Player / Cinematic Backdrop Section -->
    <div class="relative w-full h-[55vh] md:h-[75vh] bg-[#090a0f] flex items-center justify-center overflow-hidden group">
      <!-- Backdrop Shimmer Layer -->
      <div class="absolute inset-0 skeleton-shimmer z-0"></div>

      <img 
        :src="show.image" 
        :alt="show.title" 
        class="absolute inset-0 w-full h-full object-cover opacity-50 md:opacity-60 transition-transform duration-[10000ms] ease-out scale-105 group-hover:scale-110 z-10"
        @error="e => e.target.src='/assets/placeholder.png'"
      />
      
      <!-- Gradients -->
      <div class="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/40 to-transparent z-10"></div>
      <div class="absolute inset-0 bg-gradient-to-r from-[#090a0f] via-transparent to-transparent hidden md:block w-3/4 z-10"></div>

      <!-- Play Button Overlay -->
      <div class="relative z-20 flex items-center justify-center group cursor-pointer" @click="router.push(`/watch-show/${show.slug || show.id}`)">
        <div class="absolute w-24 h-24 md:w-32 md:h-32 bg-blue-500/30 rounded-full blur-2xl group-hover:scale-150 transition-all duration-500"></div>
        <div class="absolute w-[104px] h-[104px] md:w-[140px] md:h-[140px] rounded-full border border-blue-500/0 group-hover:border-blue-500/50 border-t-blue-400 opacity-0 group-hover:opacity-100 group-hover:animate-spin transition-all duration-700 pointer-events-none"></div>
        <button class="relative flex items-center justify-center w-24 h-24 md:w-32 md:h-32 bg-white/10 hover:bg-white/20 backdrop-blur-2xl border border-white/10 hover:border-blue-400/50 rounded-full transition-all duration-300 hover:scale-110 shadow-[0_8px_30px_rgba(0,0,0,0.5)] group-hover:shadow-[0_0_40px_rgba(59,130,246,0.6)]">
          <svg class="w-10 h-10 md:w-14 md:h-14 text-white ml-2 transition-transform duration-300 group-hover:scale-110 drop-shadow-lg" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
        </button>
      </div>
    </div>


    <!-- Show Metadata Section -->
    <div class="relative z-20 px-4 md:px-12 -mt-16 md:-mt-32 max-w-5xl">
      <h1 class="text-4xl md:text-6xl font-black text-white drop-shadow-2xl mb-4 tracking-tight">{{ show.title }}</h1>
      
      <div class="flex flex-wrap items-center gap-2 md:gap-3 text-xs md:text-sm font-bold text-gray-400 mb-6 drop-shadow-md">
        <span class="text-green-400">{{ show.match || 'Free' }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500 hidden md:block" v-if="show.year"></span>
        <span class="text-white/90" v-if="show.year">{{ show.year }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500 hidden md:block" v-if="show.rating"></span>
        <span class="px-1.5 py-0.5 bg-white/20 rounded text-white text-[10px] md:text-xs" v-if="show.rating">{{ show.rating }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500 hidden md:block" v-if="seasons.length > 0"></span>
        <span class="text-white/90" v-if="seasons.length > 0">{{ seasons.length }} Seasons</span>
        <span class="w-1 h-1 rounded-full bg-gray-500 hidden md:block" v-if="show.quality"></span>
        <span class="text-white/90" v-if="show.quality">{{ show.quality }}</span>
      </div>

      <p class="text-gray-300 text-sm md:text-lg leading-relaxed mb-8 max-w-3xl">
        {{ show.description }}
      </p>
      
      <!-- Action Buttons -->
      <div class="flex flex-wrap items-center justify-center md:justify-start gap-4 mb-8 md:mb-12">
        <button @click="router.push(`/watch-show/${show.slug || show.id}`)" class="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white px-8 py-3.5 md:py-4 rounded-xl font-black text-sm md:text-lg flex items-center shadow-[0_0_20px_rgba(59,130,246,0.4)] hover:shadow-[0_0_30px_rgba(59,130,246,0.6)] hover:-translate-y-1 transition-all">
          <svg class="w-5 h-5 md:w-6 md:h-6 mr-2" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
          Watch Episode 1
        </button>
        
        <button @click="toggleWatchlist" :disabled="isWatchlistLoading" class="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white p-3.5 md:p-4 rounded-xl transition-all border border-white/10 hover:border-white/30 hover:-translate-y-1 shadow-lg disabled:opacity-50" :title="show.inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'">
          <svg v-if="!show.inWatchlist" class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"></path></svg>
          <svg v-else class="w-5 h-5 md:w-6 md:h-6 text-green-400" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>
        </button>
        
        <button class="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white p-3.5 md:p-4 rounded-xl transition-all border border-white/10 hover:border-white/30 hover:-translate-y-1 shadow-lg" title="Share">
          <svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path></svg>
        </button>
      </div>
    </div>

    <!-- Episodes Section -->
    <div class="relative z-20 px-4 md:px-12 mt-8 md:mt-12 max-w-5xl">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-2xl md:text-3xl font-bold text-white flex items-center">
          <span class="text-blue-500 mr-2">|</span> Episodes
        </h2>
        
        <!-- Season Selector -->
        <div class="relative group">
          <select 
            v-model="selectedSeason" 
            class="appearance-none bg-[#1a1c23] hover:bg-[#252830] transition-colors border border-white/10 text-white py-2.5 pl-5 pr-12 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer font-bold text-sm"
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
      <div class="space-y-4" v-if="episodes.length > 0">
        <div 
          v-for="ep in episodes" 
          :key="ep.id"
          @click="router.push(`/watch-show/${show.slug || show.id}?episode=${ep.slug || ep.id}&season=${selectedSeason}`)"
          class="flex flex-col sm:flex-row gap-4 md:gap-6 p-3 md:p-4 rounded-xl bg-[#1a1c23]/40 hover:bg-[#1a1c23]/90 border border-white/5 hover:border-white/10 transition-all duration-300 cursor-pointer group"
        >
          <!-- Thumbnail -->
          <div class="relative w-full sm:w-48 md:w-60 aspect-video flex-shrink-0 rounded-lg overflow-hidden bg-gray-800">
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
                <div class="bg-black/50 backdrop-blur-md rounded-full p-2.5 border border-white/20 shadow-[0_0_20px_rgba(255,255,255,0.2)]">
                  <svg class="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
                </div>
              </div>
              <!-- Duration Badge -->
              <span class="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] md:text-xs font-bold px-1.5 py-0.5 rounded backdrop-blur-sm z-30">
                {{ ep.duration }}
              </span>
            </SkeletonImage>
          </div>

          
          <!-- Info -->
          <div class="flex-1 flex flex-col justify-center py-1">
            <div class="flex items-center justify-between mb-1">
              <h3 class="text-white font-bold text-base md:text-lg group-hover:text-blue-400 transition-colors">
                {{ ep.episodeNumber }}. {{ ep.title }}
              </h3>
            </div>
            <p class="text-gray-400 text-xs md:text-sm line-clamp-2 md:line-clamp-3 mt-1.5 leading-relaxed">
              {{ ep.description }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- More Like This Row -->
    <div class="px-4 md:px-8 mt-4 md:mt-12 border-t border-white/5 pt-8">
      <ContentRow v-if="relatedShows.length > 0" title="More Like This" :items="relatedShows" route-prefix="/shows/details" watch-prefix="/watch-show" />
    </div>
    </template>
  </div>
</template>