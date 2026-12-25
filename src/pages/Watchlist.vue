<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import WatchlistService from '@/services/watchlist.service'
import { useAuth } from '@/store/useAuth'
import { resolveMediaUrl } from '@/store/api'

const router = useRouter()
const { userId } = useAuth()
const watchlist = ref([])
const isLoading = ref(true)

const fetchWatchlist = async () => {
  isLoading.value = true
  try {
    const response = await WatchlistService.getWatchlist(userId.value)
    // Safely extract the array regardless of exactly how the backend returns it
    const data = response?.Niox_Play_App || response?.data || []
    const itemsArray = Array.isArray(data) ? data : (data.watchlist || data.data || [])

    watchlist.value = itemsArray.map(item => {
      const rawType = (item.video_type || item.post_type || item.type || '').toLowerCase()
      let type = 'movie'
      if (rawType === 'shows' || rawType === 'show' || item.show_id) type = 'show'
      else if (rawType === 'masala' || rawType === 'short' || item.masala_id) type = 'masala'

      return {
        id: item.post_id || item.masala_id || item.video_id || item.movie_id || item.show_id || item.id,
        slug: item.video_slug || item.series_slug || item.slug || '',
        title: item.post_title || item.masala_name || item.masala_title || item.video_title || item.movie_title || item.show_title || item.title || 'Untitled',
        image: resolveMediaUrl(item.post_image || item.masala_poster || item.movie_poster || item.show_poster || item.poster || item.masala_image || item.video_image || item.image),
        type,
        match: item.masala_access || item.video_access || item.movie_access || item.show_access || 'Free'
      }
    })
  } catch (error) {
    if (error.response?.status === 401) {
      router.push('/login')
    }
    console.error('Failed to fetch watchlist:', error)
  } finally {
    isLoading.value = false
  }
}

onMounted(fetchWatchlist)

const navigateToItem = (item) => {
  const targetId = item.slug || item.id
  if (item.type === 'show') {
    router.push(`/shows/details/${targetId}`)
  } else if (item.type === 'masala') {
    router.push(`/masala/details/${targetId}`)
  } else {
    router.push(`/movie/details/${targetId}`)
  }
}
</script>

<template>
  <div 
    class="min-h-screen pb-20 px-4 md:px-12 max-w-[1600px] mx-auto relative z-10"
    :style="{ paddingTop: 'max(92px, calc(76px + env(safe-area-inset-top, 0px)))' }"
  >
    
    <!-- Header -->
    <div class="mb-10 md:mb-12">
      <h1 class="text-3xl md:text-5xl font-black text-white tracking-tight drop-shadow-lg flex items-center">
        <span class="text-blue-500 mr-3">|</span> My Watchlist
      </h1>
      <p class="text-gray-400 mt-3 font-medium text-sm md:text-base max-w-2xl">Your personalized collection of movies and TV shows to watch later.</p>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="isLoading" class="py-6">
      <GridSkeleton :count="12" type="poster" />
    </div>

    <!-- Empty State -->
    <div v-else-if="watchlist.length === 0" class="flex flex-col items-center justify-center py-20 md:py-32 bg-[#1a1c23]/40 rounded-3xl border border-white/5 backdrop-blur-sm">
      <div class="bg-white/5 p-6 rounded-full mb-6 text-gray-400">
        <svg class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"></path></svg>
      </div>
      <h2 class="text-2xl md:text-3xl font-bold text-white mb-3">Your watchlist is empty</h2>
      <p class="text-gray-400 mb-8 text-center max-w-md px-4">Looks like you haven't added anything to your watchlist yet. Discover our catalog to find something to watch!</p>
      <button @click="router.push('/movies')" class="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white px-8 py-3.5 md:py-4 rounded-xl font-bold shadow-[0_0_20px_rgba(59,130,246,0.4)] hover:-translate-y-1 transition-all">
        Discover Content
      </button>
    </div>

    <!-- Watchlist Grid -->
    <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6">
      <div 
        v-for="item in watchlist" 
        :key="item.id"
        @click="navigateToItem(item)"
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
            <p class="text-white font-black text-xs md:text-sm line-clamp-1 tracking-wide drop-shadow-md">{{ item.title }}</p>
            <div class="flex items-center space-x-1.5 md:space-x-2 mt-1 md:mt-1.5 text-[9px] md:text-[11px] font-bold text-gray-300 uppercase tracking-wider">
              <span class="text-green-400">{{ item.match || 'Free' }}</span>
              <span class="w-1 h-1 rounded-full bg-gray-500"></span>
              <span>{{ item.type === 'show' ? 'Series' : item.type === 'masala' ? 'Masala' : 'Movie' }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>


  </div>
</template>