<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import SearchService from '@/services/search.service'
import { resolveMediaUrl } from '@/store/api'

const router = useRouter()
const searchQuery = ref('')
const searchResults = ref([])
const isLoading = ref(false)
const hasSearched = ref(false)
let debounceTimeout = null

const performSearch = async () => {
  if (!searchQuery.value.trim()) {
    searchResults.value = []
    hasSearched.value = false
    return
  }

  isLoading.value = true
  hasSearched.value = true
  try {
    const response = await SearchService.searchContent(searchQuery.value)
    // Extract the array from your API response
    const data = response?.Niox_Play_App || response?.data || []
    
    let resultsArray = []
    if (Array.isArray(data)) {
      resultsArray = data
    } else {
      resultsArray = [
        ...(data.movies || []),
        ...(data.shows || []),
        ...(data.masala || data.masalas || []),
        ...(data.videos || []),
        ...(data.search_results || data.data || [])
      ]
    }

    searchResults.value = resultsArray.map(item => {
      const rawType = (item.video_type || item.type || '').toLowerCase()
      let type = 'movie'
      if (rawType === 'shows' || rawType === 'show' || item.show_id) type = 'show'
      else if (rawType === 'masala' || rawType === 'short' || item.masala_id) type = 'masala'

      return {
        id: item.masala_id || item.video_id || item.movie_id || item.show_id || item.id,
        slug: item.video_slug || item.series_slug || item.show_slug || item.slug || '',
        title: item.masala_name || item.masala_title || item.video_title || item.movie_title || item.show_title || item.title,
        image: resolveMediaUrl(item.masala_poster || item.movie_poster || item.show_poster || item.poster || item.masala_image || item.video_image || item.image),
        type,
        match: item.video_access || item.movie_access || item.show_access || item.masala_access || 'Free'
      }
    })
  } catch (error) {
    console.error('Failed to search content:', error)
    searchResults.value = []
  } finally {
    isLoading.value = false
  }
}

// Watch the search input and debounce the API call by 500ms
watch(searchQuery, (newVal) => {
  clearTimeout(debounceTimeout)
  debounceTimeout = setTimeout(() => {
    performSearch()
  }, 500)
})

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
    
    <!-- Search Header -->
    <div class="mb-12 max-w-4xl mx-auto text-center">
      <h1 class="text-3xl md:text-5xl font-black text-white tracking-tight drop-shadow-lg mb-6">What are you looking for?</h1>
      <div class="relative group">
        <input 
          v-model="searchQuery" 
          type="text" 
          placeholder="Search for movies, shows, etc." 
          class="w-full bg-[#1a1c23]/80 border-2 border-white/10 text-white px-6 py-4 md:py-5 rounded-xl md:rounded-full text-lg md:text-xl focus:outline-none focus:border-blue-500 focus:bg-[#1a1c23] transition-all shadow-2xl backdrop-blur-md"
        />
        <div class="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors">
          <svg class="w-6 h-6 md:w-8 md:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
        </div>
      </div>
    </div>

    <!-- Search Results Grid -->
    <div v-if="isLoading" class="py-6">
      <GridSkeleton :count="12" type="poster" />
    </div>

    <div v-else-if="hasSearched && searchResults.length === 0" class="text-center py-20">
      <p class="text-xl md:text-2xl text-gray-400 font-medium">No results found for "<span class="text-white">{{ searchQuery }}</span>"</p>
    </div>

    <div v-else-if="searchResults.length > 0" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6">
      <div 
        v-for="item in searchResults" 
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
              <span class="text-green-400">{{ item.match }}</span>
              <span class="w-1 h-1 rounded-full bg-gray-500"></span>
              <span>{{ item.type === 'show' ? 'Series' : item.type === 'masala' ? 'Masala' : 'Movie' }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>


  </div>
</template>