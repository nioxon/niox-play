<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import ContentRow from '@/components/home/ContentRow.vue'
import MovieService from '@/services/movie.service'
import HomeService from '@/services/home.service'
import { resolveMediaUrl } from '@/store/api'

const router = useRouter()
const route = useRoute()
const isLoading = ref(true)

const allMovies = ref([])
const currentPage = ref(1)
const isFetchingMore = ref(false)
const hasMore = ref(true)

// Dynamic filters from API
const filters = ref([{ id: 'All', name: 'All', type: 'all' }])
const activeFilter = ref(filters.value[0])

const fetchFilters = async () => {
  try {
    const [langRes, genreRes] = await Promise.all([
      HomeService.getLanguages(),
      HomeService.getGenres()
    ])
    
    const langs = (langRes?.Niox_Play_App || langRes?.data || []).map(l => ({ 
      id: l.language_id || l.id, 
      name: l.language_name || l.name, 
      type: 'lang' 
    }))
    
    const genres = (genreRes?.Niox_Play_App || genreRes?.data || []).map(g => ({ 
      id: g.genre_id || g.id, 
      name: g.genre_name || g.name, 
      type: 'genre' 
    }))
    
    filters.value = [
      { id: 'All', name: 'All', type: 'all' },
      ...genres,
      ...langs
    ]
    
    // Check for query parameters to pre-select a filter
    if (route.query.lang) {
      const matched = filters.value.find(f => f.type === 'lang' && String(f.id) === String(route.query.lang))
      if (matched) activeFilter.value = matched
    } else if (route.query.genre) {
      const matched = filters.value.find(f => f.type === 'genre' && String(f.id) === String(route.query.genre))
      if (matched) activeFilter.value = matched
    }
    
  } catch (error) {
    console.error('Failed to fetch filters:', error)
  }
}

const fetchMovies = async (loadMore = false) => {
  if (loadMore) {
    if (!hasMore.value || isFetchingMore.value) return
    isFetchingMore.value = true
    currentPage.value++
  } else {
    isLoading.value = true
    currentPage.value = 1
    hasMore.value = true
    allMovies.value = []
  }

  try {
    let response;
    if (activeFilter.value.type === 'all') {
      response = await MovieService.getMovies(currentPage.value, 'new')
    } else {
      const filterData = { filter: 'new', lang_id: '', genre_id: '' }
      if (activeFilter.value.type === 'lang') filterData.lang_id = String(activeFilter.value.id)
      if (activeFilter.value.type === 'genre') filterData.genre_id = String(activeFilter.value.id)
      response = await MovieService.getMoviesFilter(currentPage.value, filterData)
    }

    const getCleanImageUrl = (url) => {
      if (!url) return '/assets/placeholder.png'
      const doubleUrlMatch = url.match(/https?:\/\/[^\/]+\/(https?:\/\/.*)/)
      if (doubleUrlMatch) {
        return resolveMediaUrl(doubleUrlMatch[1])
      }
      return resolveMediaUrl(url)
    }

    const appData = response?.Niox_Play_App || response?.data || []
    const moviesArray = Array.isArray(appData) ? appData : (appData.movies || appData.data || [])
    
    const mapped = moviesArray.map(m => ({
      id: m.movie_id || m.id,
      slug: m.video_slug || m.slug || '',
      title: m.movie_title || m.title,
      image: getCleanImageUrl(m.movie_poster || m.poster || m.movie_image || m.image),
      duration: m.movie_duration || m.duration,
      match: m.movie_access || m.access || 'Free'
    }))

    if (mapped.length === 0) {
      hasMore.value = false
    } else {
      if (loadMore) {
        allMovies.value.push(...mapped)
      } else {
        allMovies.value = mapped
      }
    }
  } catch (error) {
    console.error('Failed to fetch movies:', error)
  } finally {
    isLoading.value = false
    isFetchingMore.value = false
  }
}

// Generate some mock categorizations by re-using the fetched data
const actionMovies = computed(() => [...allMovies.value].sort(() => 0.5 - Math.random()))
const hindiMovies = computed(() => [...allMovies.value].sort(() => 0.5 - Math.random()))
const scifiMovies = computed(() => [...allMovies.value].sort(() => 0.5 - Math.random()))
const englishMovies = computed(() => [...allMovies.value].sort(() => 0.5 - Math.random()))

// Filtered grid directly uses API returned items
const filteredGrid = computed(() => allMovies.value)

const handleScroll = () => {
  // Only trigger infinite scrolling in the grid view, not the "All" view carousel
  if (activeFilter.value.type === 'all') return
  
  const bottomOfWindow = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 800
  if (bottomOfWindow && hasMore.value && !isFetchingMore.value && !isLoading.value) {
    fetchMovies(true)
  }
}

watch(activeFilter, () => {
  fetchMovies(false)
})

onMounted(async () => {
  await fetchFilters()
  fetchMovies()
  window.addEventListener('scroll', handleScroll)
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <div 
    class="min-h-screen pb-24 relative z-10 max-w-[1600px] mx-auto md:pt-28"
    :style="{ paddingTop: 'max(84px, calc(68px + env(safe-area-inset-top, 0px)))' }"
  >
    
    <!-- Header & Filter Bar -->
    <div class="px-4 md:px-12 mb-8 md:mb-12">
      <div class="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-6">
        <div class="flex-shrink-0">
          <h1 class="text-4xl md:text-6xl font-black text-white tracking-tight drop-shadow-2xl">Movies</h1>
          <p class="text-gray-400 mt-2 font-medium text-sm md:text-base">Explore by category, genre, or language.</p>
        </div>
        
        <!-- Scrollable Filter Pills -->
        <div class="flex items-center space-x-2 md:space-x-3 overflow-x-auto scrollbar-hide pb-3 xl:pb-0 w-full xl:w-auto -mx-4 px-4 xl:mx-0 xl:px-0 mask-edges">
          <button 
            v-for="filter in filters" 
            :key="filter.id + filter.type"
            @click="activeFilter = filter"
            class="px-5 py-2 md:px-6 md:py-2.5 rounded-full font-bold text-xs md:text-sm whitespace-nowrap transition-all duration-300 border border-transparent"
            :class="activeFilter.id === filter.id && activeFilter.type === filter.type
              ? 'bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.5)] scale-105' 
              : 'bg-[#1a1c23]/80 text-gray-300 hover:text-white hover:bg-white/10 border-white/5 hover:scale-105'"
          >
            {{ filter.name }}
          </button>
        </div>
      </div>
    </div>

    <!-- "All" View - Dynamic Content Rows -->
    <transition name="fade" mode="out-in">
      <div v-if="activeFilter.type === 'all'" class="px-4 md:px-8 space-y-8 md:space-y-12">
        <ContentRow title="Trending Movies" :items="allMovies" :loading="isLoading" route-prefix="/movie/details" watch-prefix="/watch-movie" />
        <ContentRow title="Action & Adventure" :items="actionMovies" :loading="isLoading" route-prefix="/movie/details" watch-prefix="/watch-movie" />
        <ContentRow title="Hindi Blockbusters" :items="hindiMovies" :loading="isLoading" route-prefix="/movie/details" watch-prefix="/watch-movie" />
        <ContentRow title="Sci-Fi & Fantasy" :items="scifiMovies" :loading="isLoading" route-prefix="/movie/details" watch-prefix="/watch-movie" />
        <ContentRow title="Hollywood Hits" :items="englishMovies" :loading="isLoading" route-prefix="/movie/details" watch-prefix="/watch-movie" />
      </div>

      <!-- Grid View - Shown when a specific filter is active -->
      <div v-else class="px-4 md:px-12">
        <h2 class="text-xl md:text-2xl font-bold text-gray-200 mb-6 tracking-wide flex items-center">
          <span class="text-blue-500 mr-2">|</span> Top {{ activeFilter.name }} Movies
        </h2>
        
        <!-- Grid Skeleton while loading initial filter results -->
        <GridSkeleton v-if="isLoading" :count="12" type="poster" />

        <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6">
          <div 
            v-for="item in filteredGrid" 
            :key="item.id"
            @click="router.push(`/movie/details/${item.slug || item.id}`)"
            class="relative aspect-[2/3] rounded-xl overflow-hidden cursor-pointer transform transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] group/card hover:scale-[1.10] hover:shadow-[0_20px_40px_rgba(0,0,0,0.8)] hover:z-50 bg-[#1a1c23] border border-white/5"
          >
            <SkeletonImage 
              :src="item.image" 
              :alt="item.title" 
              aspect="poster" 
              custom-class="w-full h-full"
              img-class="w-full h-full object-cover transition-transform duration-700 group-hover/card:scale-110" 
              rounded="rounded-none"
            />
            
            <!-- Hover Info Overlay -->
            <div class="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/60 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-500 flex flex-col justify-end p-3 md:p-4 z-20">
              <div class="translate-y-6 group-hover/card:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]">
                
                <div class="flex items-center space-x-2 mb-2 w-full">
                  <button @click.stop="router.push(`/watch-movie/${item.slug || item.id}`)" class="flex-1 flex items-center justify-center bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white rounded px-2 py-1.5 md:px-0 md:py-2 font-black text-[10px] md:text-[13px] hover:-translate-y-1 hover:shadow-[0_0_15px_rgba(59,130,246,0.5)] transition-all duration-300">
                    <svg class="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-1.5" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
                    Play
                  </button>
                  <button class="flex-none flex items-center justify-center bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/10 hover:border-white/30 text-white rounded p-1.5 md:p-2 hover:-translate-y-1 transition-all duration-300 shadow-[0_4px_10px_rgba(0,0,0,0.3)]">
                    <svg class="w-3 h-3 md:w-5 md:h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"></path></svg>
                  </button>
                </div>
                
                <p class="text-white font-black text-xs md:text-sm line-clamp-1 tracking-wide drop-shadow-md">{{ item.title }}</p>
                <div class="flex items-center space-x-1.5 md:space-x-2 mt-1 md:mt-1.5 text-[9px] md:text-[11px] font-bold text-gray-300 uppercase tracking-wider">
                  <span class="text-green-400">{{ item.match || 'Free' }}</span>
                  <span class="w-1 h-1 rounded-full bg-gray-500"></span>
                  <span>{{ activeFilter.name }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Infinite Scroll Skeletons -->
        <div v-if="isFetchingMore" class="mt-6">
          <GridSkeleton :count="6" type="poster" />
        </div>
      </div>

    </transition>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.4s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
/* Soft edge masking for horizontal scroll */
.mask-edges {
  -webkit-mask-image: linear-gradient(to right, transparent, black 5%, black 95%, transparent);
  mask-image: linear-gradient(to right, transparent, black 5%, black 95%, transparent);
}
</style>