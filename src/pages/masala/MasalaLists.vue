<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import MasalaService from '@/services/masala.service'
import HomeService from '@/services/home.service'

const router = useRouter()
const route = useRoute()
const isLoading = ref(true)

const allMasala = ref([])
const currentPage = ref(1)
const isFetchingMore = ref(false)
const hasMore = ref(true)

// Dynamic filters from API
const filters = ref([{ id: 'For You', name: 'For You', type: 'all' }])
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
      { id: 'For You', name: 'For You', type: 'all' },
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

// Generate a random view count for the UI
const randomViews = () => {
  return (Math.random() * 5 + 0.1).toFixed(1) + 'M'
}

const fetchMasala = async (loadMore = false) => {
  if (loadMore) {
    if (!hasMore.value || isFetchingMore.value) return
    isFetchingMore.value = true
    currentPage.value++
  } else {
    isLoading.value = true
    currentPage.value = 1
    hasMore.value = true
    allMasala.value = []
  }

  try {
    let response;
    if (activeFilter.value.type === 'all') {
      response = await MasalaService.getMasala(currentPage.value, 'rand')
    } else {
      const filterData = { filter: 'new', lang_id: '', genre_id: '' }
      if (activeFilter.value.type === 'lang') filterData.lang_id = String(activeFilter.value.id)
      if (activeFilter.value.type === 'genre') filterData.genre_id = String(activeFilter.value.id)
      response = await MasalaService.getMasalaFilter(currentPage.value, filterData)
    }

    const appData = response?.Niox_Play_App || response?.data || response || {}
    const masalaArray = Array.isArray(appData) ? appData : (appData.masala || appData.masala_list || appData.videos || appData.data || [])
    
    const mapped = masalaArray.map(m => ({
      id: m.masala_id || m.id || m.video_id || m.movie_id,
      title: m.masala_name || m.masala_title || m.video_title || m.title || m.movie_title || 'Untitled',
      image: m.masala_poster || m.masala_image || m.video_image || m.image || m.movie_poster || m.poster || m.slider_image || '/assets/placeholder.png',
      views: m.views || randomViews()
    }))

    if (mapped.length === 0) {
      hasMore.value = false
    } else {
      if (loadMore) {
        allMasala.value.push(...mapped)
      } else {
        allMasala.value = mapped
      }
    }
  } catch (error) {
    console.error('Failed to fetch Masala shorts:', error)
  } finally {
    isLoading.value = false
    isFetchingMore.value = false
  }
}

// Filtered grid directly uses API returned items
const filteredGrid = computed(() => allMasala.value)

const handleScroll = () => {
  // Masala always displays a grid, so we can infinitely scroll everywhere
  const bottomOfWindow = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 800
  if (bottomOfWindow && hasMore.value && !isFetchingMore.value && !isLoading.value) {
    fetchMasala(true)
  }
}

watch(activeFilter, () => {
  fetchMasala(false)
})

onMounted(async () => {
  await fetchFilters()
  fetchMasala()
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
          <h1 class="text-4xl md:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-red-500 tracking-tight drop-shadow-2xl flex items-center">
            <svg class="w-10 h-10 md:w-14 md:h-14 mr-3 text-orange-500 drop-shadow-[0_0_15px_rgba(249,115,22,0.8)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z"></path></svg>
            Masala Shorts
          </h1>
          <p class="text-gray-400 mt-2 font-medium text-sm md:text-base">Bite-sized, spicy entertainment for your quick breaks.</p>
        </div>
        
        <!-- Scrollable Filter Pills -->
        <div class="flex items-center space-x-2 md:space-x-3 overflow-x-auto scrollbar-hide pb-3 xl:pb-0 w-full xl:w-auto -mx-4 px-4 xl:mx-0 xl:px-0 mask-edges">
          <button 
            v-for="filter in filters" 
            :key="filter.id + filter.type"
            @click="activeFilter = filter"
            class="px-5 py-2 md:px-6 md:py-2.5 rounded-full font-bold text-xs md:text-sm whitespace-nowrap transition-all duration-300 border border-transparent"
            :class="activeFilter.id === filter.id && activeFilter.type === filter.type
              ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-[0_0_20px_rgba(249,115,22,0.5)] scale-105' 
              : 'bg-[#1a1c23]/80 text-gray-300 hover:text-white hover:bg-white/10 border-white/5 hover:scale-105'"
          >
            {{ filter.name }}
          </button>
        </div>
      </div>
    </div>

    <!-- Grid View - Vertical 9:16 Aspect Ratio Cards -->
    <div class="px-4 md:px-12">
      <!-- Loading Skeletons -->
      <div v-if="isLoading" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6">
        <div v-for="n in 12" :key="n" class="w-full aspect-[9/16] rounded-xl bg-[#1a1c23] animate-pulse border border-white/5"></div>
      </div>

      <!-- Content Grid -->
      <transition name="fade">
        <div v-if="!isLoading" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6">
          <div 
            v-for="item in filteredGrid" 
            :key="item.id" 
            @click="router.push(`/masala/details/${item.id}`)"
            class="relative aspect-[9/16] rounded-xl overflow-hidden cursor-pointer transform transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] group/card hover:scale-[1.05] hover:shadow-[0_20px_40px_rgba(249,115,22,0.3)] hover:z-50 bg-[#1a1c23] border border-white/5"
          >
            <!-- Image with slight zoom on hover -->
            <img :src="item.image" :alt="item.title" @error="e => e.target.src='/assets/placeholder.png'" class="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover/card:scale-110" loading="lazy" />
            
            <!-- Top Gradient Overlay (for the flame icon) -->
            <div class="absolute top-0 w-full h-24 bg-gradient-to-b from-[#090a0f]/80 to-transparent"></div>
            
            <div class="absolute top-3 right-3 bg-black/50 backdrop-blur-md rounded-full p-1.5 border border-orange-500/30">
              <svg class="w-3.5 h-3.5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z"></path></svg>
            </div>
            
            <!-- Bottom Gradient Overlay -->
            <div class="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/40 to-transparent opacity-80 group-hover/card:opacity-100 transition-opacity duration-500 flex flex-col justify-end p-4">
              <div class="translate-y-3 group-hover/card:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]">
                <h3 class="text-white font-black text-sm md:text-base line-clamp-2 leading-snug drop-shadow-md">{{ item.title }}</h3>
                <p class="text-gray-300 text-xs mt-1.5 font-medium">{{ item.views }} Views</p>
              </div>
            </div>

            <!-- Play Overlay (Appears on Hover, Centered) -->
            <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 pointer-events-none">
               <div class="bg-gradient-to-br from-orange-500 to-red-600 backdrop-blur-xl rounded-full p-4 shadow-[0_0_30px_rgba(249,115,22,0.8)] text-white transform scale-90 group-hover/card:scale-100 transition-transform duration-300">
                 <svg class="w-6 h-6 md:w-8 md:h-8 pl-1" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
               </div>
            </div>
          </div>
        </div>
      </transition>
      
      <!-- Infinite Scroll Spinner -->
      <div v-if="isFetchingMore" class="flex justify-center py-10 w-full">
        <div class="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.4s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.mask-edges {
  -webkit-mask-image: linear-gradient(to right, transparent, black 5%, black 95%, transparent);
  mask-image: linear-gradient(to right, transparent, black 5%, black 95%, transparent);
}
</style>
