<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ContentRow from '@/components/home/ContentRow.vue'
import MovieService from '@/services/movie.service'
import WatchlistService from '@/services/watchlist.service'
import { useAuth } from '@/store/useAuth'
import { resolveMediaUrl } from '@/store/api'

const route = useRoute()
const router = useRouter()
const { userId } = useAuth()

const movie = ref({})
const relatedMovies = ref([])
const cast = ref([])
const directors = ref([])
const isLoading = ref(true)
const isWatchlistLoading = ref(false)

const decodeHtml = (html) => {
  if (!html) return '';
  const txt = document.createElement('textarea');
  txt.innerHTML = html;
  return txt.value.replace(/<[^>]*>?/gm, ''); // Strip HTML tags
}

const fetchMovieDetails = async () => {
  isLoading.value = true
  try {
    const movieId = route.params.id
    const response = await MovieService.getMovieDetails(userId.value || 1, movieId)
    const data = response?.Niox_Play_App || {}
    
    movie.value = {
      id: data.movie_id,
      slug: data.video_slug || data.slug || '',
      title: data.movie_title,
      image: resolveMediaUrl(data.movie_image),
      description: decodeHtml(data.description),
      year: data.release_date ? data.release_date.split(' ').pop() : '',
      match: data.movie_access,
      rating: data.content_rating || 'U/A 13+',
      duration: data.movie_duration,
      quality: '4K UHD',
      trailer: data.movies_trailer_url,
      inWatchlist: data.in_watchlist === true || data.in_watchlist === 'true'
    }

    cast.value = (data.actor_list || []).map(actor => ({
      id: actor.ad_id,
      name: actor.ad_name,
      image: resolveMediaUrl(actor.ad_image)
    }))

    directors.value = (data.director_list || []).map(director => ({
      id: director.ad_id,
      name: director.ad_name,
      image: resolveMediaUrl(director.ad_image)
    }))

    relatedMovies.value = (data.related_movies || []).map(m => ({
      id: m.movie_id,
      slug: m.video_slug || m.slug || '',
      title: m.movie_title,
      image: resolveMediaUrl(m.movie_poster),
      duration: m.movie_duration,
      match: m.movie_access
    }))

    if (movie.value.slug && String(movieId) !== String(movie.value.slug)) {
      router.replace(`/movie/details/${movie.value.slug}`)
    }
  } catch (error) {
    console.error('Failed to fetch movie details:', error)
  } finally {
    isLoading.value = false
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
    if (movie.value.inWatchlist) {
      await WatchlistService.removeFromWatchlist(userId.value, movie.value.id, 'Movies')
      movie.value.inWatchlist = false
    } else {
      await WatchlistService.addToWatchlist(userId.value, movie.value.id, 'Movies')
      movie.value.inWatchlist = true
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

onMounted(fetchMovieDetails)

// Refetch if the route ID changes
watch(() => route.params.id, () => {
  fetchMovieDetails()
  window.scrollTo(0, 0)
})
</script>

<template>
  <div class="pb-20">
    <!-- Cinematic Details Skeleton while loading -->
    <DetailsSkeleton v-if="isLoading" type="movie" />
    
    <template v-else>
    <!-- Player / Cinematic Backdrop Section -->
    <div class="relative w-full h-[55vh] md:h-[75vh] bg-[#090a0f] flex items-center justify-center overflow-hidden group">
      <!-- Backdrop Shimmer Layer -->
      <div class="absolute inset-0 skeleton-shimmer z-0"></div>

      <img 
        :src="movie.image" 
        :alt="movie.title" 
        class="absolute inset-0 w-full h-full object-cover opacity-50 md:opacity-60 transition-transform duration-[10000ms] ease-out scale-105 group-hover:scale-110 z-10"
        @error="e => e.target.src='/assets/placeholder.png'"
      />
      
      <!-- Gradients -->
      <div class="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/40 to-transparent z-10"></div>
      <div class="absolute inset-0 bg-gradient-to-r from-[#090a0f] via-transparent to-transparent hidden md:block w-3/4 z-10"></div>

      <!-- Play Button Overlay -->
      <div class="relative z-20 flex items-center justify-center group cursor-pointer" @click="router.push(`/watch-movie/${movie.slug || movie.id}`)">
        <div class="absolute w-24 h-24 md:w-32 md:h-32 bg-blue-500/30 rounded-full blur-2xl group-hover:scale-150 transition-all duration-500"></div>
        <div class="absolute w-[104px] h-[104px] md:w-[140px] md:h-[140px] rounded-full border border-blue-500/0 group-hover:border-blue-500/50 border-t-blue-400 opacity-0 group-hover:opacity-100 group-hover:animate-spin transition-all duration-700 pointer-events-none"></div>
        <button class="relative flex items-center justify-center w-24 h-24 md:w-32 md:h-32 bg-white/10 hover:bg-white/20 backdrop-blur-2xl border border-white/10 hover:border-blue-400/50 rounded-full transition-all duration-300 hover:scale-110 shadow-[0_8px_30px_rgba(0,0,0,0.5)] group-hover:shadow-[0_0_40px_rgba(59,130,246,0.6)]">
          <svg class="w-10 h-10 md:w-14 md:h-14 text-white ml-2 transition-transform duration-300 group-hover:scale-110 drop-shadow-lg" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
        </button>
      </div>
    </div>

    <!-- Movie Metadata Section -->
    <div class="relative z-20 px-4 md:px-12 -mt-16 md:-mt-32 max-w-5xl">
      <h1 class="text-4xl md:text-6xl font-black text-white drop-shadow-2xl mb-4 tracking-tight">{{ movie.title }}</h1>
      
      <div class="flex flex-wrap items-center gap-2 md:gap-3 text-xs md:text-sm font-bold text-gray-400 mb-6 drop-shadow-md">
        <span class="text-green-400">{{ movie.match || 'Free' }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500 hidden md:block" v-if="movie.year"></span>
        <span class="text-white/90" v-if="movie.year">{{ movie.year }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500 hidden md:block" v-if="movie.rating"></span>
        <span class="px-1.5 py-0.5 bg-white/20 rounded text-white text-[10px] md:text-xs" v-if="movie.rating">{{ movie.rating }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500 hidden md:block" v-if="movie.duration"></span>
        <span class="text-white/90" v-if="movie.duration">{{ movie.duration }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500 hidden md:block" v-if="movie.quality"></span>
        <span class="text-white/90" v-if="movie.quality">{{ movie.quality }}</span>
      </div>

      <p class="text-gray-300 text-sm md:text-lg leading-relaxed mb-8 max-w-3xl">
        {{ movie.description }}
      </p>

      <!-- Action Buttons -->
      <div class="flex flex-wrap items-center justify-center md:justify-start gap-4 mb-12">
        <button @click="router.push(`/watch-movie/${movie.slug || movie.id}`)" class="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white px-8 py-3.5 md:py-4 rounded-xl font-black text-sm md:text-lg flex items-center shadow-[0_0_20px_rgba(59,130,246,0.4)] hover:shadow-[0_0_30px_rgba(59,130,246,0.6)] hover:-translate-y-1 transition-all">
          <svg class="w-5 h-5 md:w-6 md:h-6 mr-2" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
          Watch Now
        </button>
        
        <button @click="toggleWatchlist" :disabled="isWatchlistLoading" class="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white p-3.5 md:p-4 rounded-xl transition-all border border-white/10 hover:border-white/30 hover:-translate-y-1 shadow-lg disabled:opacity-50" :title="movie.inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'">
          <svg v-if="!movie.inWatchlist" class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"></path></svg>
          <svg v-else class="w-5 h-5 md:w-6 md:h-6 text-green-400" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>
        </button>
        
        <button class="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white p-3.5 md:p-4 rounded-xl transition-all border border-white/10 hover:border-white/30 hover:-translate-y-1 shadow-lg" title="Share">
          <svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path></svg>
        </button>
      </div>
    </div>

    <!-- Cast & Crew Section -->
    <div class="px-4 md:px-12 mt-12 max-w-5xl relative z-20" v-if="cast.length > 0 || directors.length > 0">
      <h2 class="text-xl md:text-2xl font-bold text-white mb-6">Cast & Crew</h2>
      <div class="flex flex-wrap gap-6 md:gap-8">
        <div v-for="person in [...directors, ...cast]" :key="person.id" class="flex flex-col items-center group w-20 md:w-24">
          <div class="w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden border-2 border-white/10 group-hover:border-blue-400 transition-colors mb-3">
            <SkeletonImage
              :src="person.image"
              :alt="person.name"
              aspect="avatar"
              custom-class="w-full h-full"
              img-class="w-full h-full object-cover"
              rounded="rounded-full"
            />
          </div>
          <span class="text-xs md:text-sm text-gray-300 text-center leading-tight group-hover:text-white transition-colors">{{ person.name }}</span>
        </div>
      </div>
    </div>

    <!-- More Like This Row -->
    <div class="px-4 md:px-8 mt-4 md:mt-12 border-t border-white/5 pt-8">
      <ContentRow v-if="relatedMovies.length > 0" title="More Like This" :items="relatedMovies" route-prefix="/movie/details" watch-prefix="/watch-movie" />
    </div>
    </template>
  </div>
</template>