<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import WatchlistService from '@/services/watchlist.service'
import { useAuth } from '@/store/useAuth'
import { postNioxData, getNetworkContext, resolveMediaUrl } from '@/store/api'

const props = defineProps({
  bannerData: {
    type: Array,
    default: () => []
  },
  loading: {
    type: Boolean,
    default: false
  }
})

const router = useRouter()
const { userId } = useAuth()

const currentIndex = ref(0)
const currentShow = computed(() => props.bannerData[currentIndex.value] || {})
const isVisible = ref(false)
const isWatchlistLoading = ref(false)

const isMobile = ref(false)
const updateScreenSize = () => {
  if (typeof window !== 'undefined') {
    isMobile.value = window.innerWidth < 768
  }
}

const currentBannerImage = computed(() => {
  const show = currentShow.value
  if (!show) return ''
  if (isMobile.value && show.image_mobile) {
    return resolveMediaUrl(show.image_mobile)
  }
  return resolveMediaUrl(show.image || show.image_mobile || '')
})

let interval
let fadeTimeout

const sendHeroAdTrack = (ad, eventName) => {
  const storedUser = localStorage.getItem('niox_user')
  let phone = ''
  try { if (storedUser) phone = JSON.parse(storedUser).phone || '' } catch (e) {}
  const netContext = getNetworkContext()
  postNioxData('/ad_track', {
    campaign_id: String(ad.campaignId || ad.id),
    creative_id: ad.creativeId ? String(ad.creativeId) : null,
    event: eventName,
    event_type: eventName,
    placement_type: 'hero_slider',
    delivery_channel: netContext.delivery_channel,
    network_type: netContext.network_type,
    is_local_bus: netContext.is_local_bus,
    bus_id: netContext.bus_id,
    seat_number: netContext.seat_number,
    user_phone: phone,
    device_type: /Mobile|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : 'desktop'
  }).catch(() => {})
}

const trackAdImpression = (ad) => {
  if (!ad || !ad.isSponsored || ad._impressionTracked) return
  ad._impressionTracked = true
  sendHeroAdTrack(ad, 'impression')
}

const trackAdClick = (ad) => {
  if (!ad || !ad.isSponsored) return
  sendHeroAdTrack(ad, 'click')
  const targetUrl = String(ad.clickUrl || '').trim()
  if (/^https?:\/\//i.test(targetUrl)) {
    window.open(targetUrl, '_blank', 'noopener,noreferrer')
  }
}

watch(currentIndex, (newIdx) => {
  const item = props.bannerData[newIdx]
  if (item && item.isSponsored) {
    trackAdImpression(item)
  }
}, { immediate: true })

const nextShow = () => {
  isVisible.value = false
  clearTimeout(fadeTimeout)
  fadeTimeout = setTimeout(() => {
    if (props.bannerData.length === 0) return
    currentIndex.value = (currentIndex.value + 1) % props.bannerData.length
    isVisible.value = true
  }, 400) // Snappier transition
}

const prevShow = () => {
  isVisible.value = false
  clearTimeout(fadeTimeout)
  fadeTimeout = setTimeout(() => {
    if (props.bannerData.length === 0) return
    currentIndex.value = (currentIndex.value - 1 + props.bannerData.length) % props.bannerData.length
    isVisible.value = true
  }, 400)
}

const nextShowManual = () => {
  nextShow()
  setAutoPlay()
}

const prevShowManual = () => {
  prevShow()
  setAutoPlay()
}

const setAutoPlay = () => {
  clearInterval(interval)
  interval = setInterval(nextShow, 12000)
}

const setIndicator = (index) => {
  if (index === currentIndex.value) return
  clearInterval(interval)
  clearTimeout(fadeTimeout)
  isVisible.value = false
  fadeTimeout = setTimeout(() => {
    currentIndex.value = index
    isVisible.value = true
    setAutoPlay()
  }, 400)
}

// Touch (Swipe) Gestures
let touchStartX = 0
const handleTouchStart = (e) => { 
  touchStartX = e.changedTouches[0].screenX 
}

const handleTouchEnd = (e) => {
  const touchEndX = e.changedTouches[0].screenX
  if (touchStartX - touchEndX > 50) nextShowManual() // Swiped left
  else if (touchEndX - touchStartX > 50) prevShowManual() // Swiped right
}

onMounted(() => {
  updateScreenSize()
  window.addEventListener('resize', updateScreenSize)
  setTimeout(() => {
    isVisible.value = true
    if (props.bannerData[0]?.isSponsored) {
      trackAdImpression(props.bannerData[0])
    }
  }, 100)
  setAutoPlay()
})

const navigateToWatch = () => {
  const show = currentShow.value
  if (!show) return
  if (show.isSponsored) {
    trackAdClick(show)
    return
  }
  if (show.type === 'show') router.push(`/watch-show/${show.id}`)
  else if (show.type === 'masala') router.push(`/masala-show/${show.id}`)
  else router.push(`/watch-movie/${show.id || 1}`)
}

const toggleWatchlist = async () => {
  const show = currentShow.value
  if (!show || isWatchlistLoading.value) return
  
  if (!userId.value) {
    router.push('/login')
    return
  }

  isWatchlistLoading.value = true
  const postType = show.type === 'show' ? 'Shows' : 'Movies'
  
  try {
    if (show.inWatchlist) {
      await WatchlistService.removeFromWatchlist(userId.value, show.id, postType)
      show.inWatchlist = false
    } else {
      await WatchlistService.addToWatchlist(userId.value, show.id, postType)
      show.inWatchlist = true
    }
  } catch (error) {
    if (error.response?.status === 401) {
      router.push('/login')
    }
    console.error('Failed to toggle watchlist:', error)
  } finally {
    isWatchlistLoading.value = false
  }
}

onUnmounted(() => {
  window.removeEventListener('resize', updateScreenSize)
  clearInterval(interval)
  clearTimeout(fadeTimeout)
})
</script>

<template>
  <!-- Skeleton Banner during loading or if data not yet loaded -->
  <HeroBannerSkeleton v-if="loading || bannerData.length === 0" />

  <div 
    v-else
    class="relative w-full h-[70vh] sm:h-[75vh] md:h-[80vh] lg:h-[85vh] flex items-end md:items-center pb-24 md:pb-20 overflow-hidden group/hero"
    @touchstart="handleTouchStart"
    @touchend="handleTouchEnd"
  >
  
    <!-- Manual Navigation Arrows (Desktop) -->
    <button @click="prevShowManual" class="absolute left-4 top-1/2 -translate-y-1/2 z-40 p-3 rounded-full bg-black/20 hover:bg-white/20 text-white backdrop-blur-md opacity-0 group-hover/hero:opacity-100 transition-all duration-300 hover:scale-110 hidden md:block border border-white/10 hover:border-white/30 shadow-2xl">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15 19l-7-7 7-7"></path></svg>
    </button>
    <button @click="nextShowManual" class="absolute right-4 top-1/2 -translate-y-1/2 z-40 p-3 rounded-full bg-black/20 hover:bg-white/20 text-white backdrop-blur-md opacity-0 group-hover/hero:opacity-100 transition-all duration-300 hover:scale-110 hidden md:block border border-white/10 hover:border-white/30 shadow-2xl">
      <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7"></path></svg>
    </button>

    <!-- Background Image -->
    <div class="absolute inset-0 bg-[#090a0f]">
      <!-- Shimmer layer behind banner while loading/fading -->
      <div class="absolute inset-0 skeleton-shimmer z-0"></div>
      
      <div class="absolute inset-0 transition-opacity duration-700 ease-in-out z-10" :class="isVisible ? 'opacity-100' : 'opacity-0'">
        <!-- Responsive Picture element: 16:9 on Desktop, 9:16 on Mobile -->
        <picture class="absolute inset-0 w-full h-full block">
          <!-- Mobile Screen: 9:16 Portrait Banner -->
          <source 
            media="(max-width: 767px)" 
            :srcset="currentShow.image_mobile || currentShow.image" 
          />
          <!-- Desktop Screen: 16:9 Landscape Banner -->
          <source 
            media="(min-width: 768px)" 
            :srcset="currentShow.image || currentShow.image_mobile" 
          />
          <img 
            :key="'img-' + currentShow.id + (isMobile ? '-m' : '-d')"
            :src="currentBannerImage" 
            :alt="currentShow.title" 
            class="absolute inset-0 w-full h-full object-cover transform transition-all duration-[15000ms] ease-out" 
            :class="[
              isMobile ? 'object-center' : 'object-top',
              isVisible ? 'scale-105 opacity-90' : 'scale-100 opacity-0'
            ]" 
            @error="e => e.target.src='/assets/placeholder.png'"
          />
        </picture>
      </div>

      <!-- Gradients for blending -->
      <div class="absolute inset-0 bg-gradient-to-r from-[#090a0f] via-[#090a0f]/80 to-transparent hidden md:block w-3/4 z-10"></div>
      <div class="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/35 to-transparent z-10"></div>
      <div class="absolute bottom-0 w-full h-56 md:h-64 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/95 to-transparent z-10"></div>
    </div>


    <!-- Content -->
    <div class="relative z-10 px-4 md:px-12 w-full max-w-3xl md:mt-20 flex flex-col items-center md:items-start text-center md:text-left">
      
      <!-- Ultra Pro Trending / Sponsored Badge -->
      <div v-if="currentShow.isSponsored" class="inline-flex items-center space-x-2 bg-amber-500/20 backdrop-blur-xl border border-amber-500/40 shadow-[0_0_20px_rgba(245,158,11,0.3)] rounded-full px-3 py-1 mb-4 md:mb-5 text-amber-300 text-[10px] md:text-[11px] font-black uppercase tracking-widest drop-shadow-lg transition-all duration-700 transform" :class="isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'">
         <span class="text-amber-400 mr-1">✦</span> {{ currentShow.sponsorTag || 'Featured Sponsor' }}
      </div>
      <div v-else class="inline-flex items-center space-x-2 bg-white/10 backdrop-blur-xl border border-white/10 shadow-[0_0_20px_rgba(0,0,0,0.5)] rounded-full px-3 py-1 mb-4 md:mb-5 text-white text-[10px] md:text-[11px] font-black uppercase tracking-widest drop-shadow-lg transition-all duration-700 transform" :class="isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'">
         <span class="text-blue-500 animate-pulse mr-1">●</span> Trending #{{ currentIndex + 1 }}
      </div>

      <!-- OTT Meta Tags -->
      <div class="flex items-center space-x-2 md:space-x-3 text-[11px] md:text-[15px] font-bold text-gray-400 mb-3 md:mb-5 tracking-wide drop-shadow-md transition-all duration-700 transform" :class="isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'">
        <span class="text-white/90" v-if="currentShow.year">{{ currentShow.year }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500" v-if="currentShow.year && currentShow.seasons"></span>
        <span class="text-white/90" v-if="currentShow.seasons">{{ currentShow.seasons }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500" v-if="currentShow.rating"></span>
        <span v-if="currentShow.rating" class="px-1.5 py-0.5 bg-white/20 rounded-md text-white text-[10px] md:text-xs">{{ currentShow.rating }}</span>
        <span class="w-1 h-1 rounded-full bg-gray-500" v-if="currentShow.quality"></span>
        <span class="text-white/90" v-if="currentShow.quality">{{ currentShow.quality }}</span>
      </div>
      <h1 class="text-5xl md:text-7xl lg:text-[6rem] font-black mb-4 md:mb-6 drop-shadow-[0_10px_20px_rgba(0,0,0,0.8)] tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-400 leading-none transition-all duration-700 delay-150 transform" :class="isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'">
        {{ currentShow.title }}
      </h1>
      <p class="text-gray-300 text-sm md:text-lg mb-8 md:mb-10 line-clamp-3 md:line-clamp-4 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] px-2 md:px-0 font-medium leading-relaxed max-w-xl transition-all duration-700 delay-300 transform" :class="isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'">
        {{ currentShow.description }}
      </p>
      <div class="flex flex-wrap items-center justify-center md:justify-start gap-4 w-full md:w-auto px-4 md:px-0 transition-all duration-700 delay-500 transform" :class="isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'">
        <button @click="navigateToWatch" class="w-full md:w-auto justify-center bg-white hover:bg-gray-200 text-black px-8 py-3.5 md:py-4 rounded-xl font-black text-sm md:text-lg flex items-center shadow-[0_0_30px_rgba(255,255,255,0.3)] hover:shadow-[0_0_40px_rgba(255,255,255,0.5)] hover:-translate-y-1 transition-all group">
          <template v-if="currentShow.isSponsored">
            <svg class="w-5 h-5 md:w-6 md:h-6 mr-2 transition-transform duration-300 group-hover:scale-110 text-amber-500" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
            {{ currentShow.ctaText || 'Learn More' }}
          </template>
          <template v-else>
            <svg class="w-5 h-5 md:w-6 md:h-6 mr-2 transition-transform duration-300 group-hover:scale-110" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
            Watch Now
          </template>
        </button>
        <button v-if="!currentShow.isSponsored" @click="toggleWatchlist" :disabled="isWatchlistLoading" class="w-full md:w-auto justify-center bg-white/20 hover:bg-white/30 backdrop-blur-xl text-white px-8 py-3.5 md:py-4 rounded-xl font-bold text-sm md:text-lg hover:-translate-y-1 transition-all border border-white/20 hover:border-white/50 shadow-[0_0_20px_rgba(0,0,0,0.5)] flex items-center disabled:opacity-50">
          <svg v-if="!currentShow.inWatchlist" class="w-5 h-5 md:w-6 md:h-6 mr-2" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"></path></svg>
          <svg v-else class="w-5 h-5 md:w-6 md:h-6 mr-2 text-green-400" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>
          {{ currentShow.inWatchlist ? 'Added to Watchlist' : 'Add to Watchlist' }}
        </button>
      </div>
    </div>
    
    <!-- Maturity Rating (Netflix/Hotstar Style) -->
    <div class="absolute bottom-28 md:bottom-32 right-0 z-40 flex items-center justify-end transition-all duration-700 delay-700 transform" :class="isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'">
      <!-- Maturity Rating Box -->
      <div class="bg-black/40 backdrop-blur-md border-l-[3px] md:border-l-4 border-white text-white/90 text-xs md:text-sm font-bold px-3 py-1.5 md:px-4 md:py-2 rounded-l-md shadow-lg flex items-center">
        {{ currentShow.rating }}
      </div>
    </div>

    <!-- Carousel Indicators -->
    <div class="absolute bottom-6 md:bottom-8 right-4 md:right-12 z-40 flex space-x-2 md:space-x-3 items-center">
      <button
        v-for="(show, index) in bannerData"
        :key="index"
        @click="setIndicator(index)"
        class="relative overflow-hidden rounded-full transition-all duration-500 shadow-md"
        :class="currentIndex === index ? 'w-8 md:w-12 h-1.5 md:h-2 bg-white/30' : 'w-1.5 h-1.5 md:w-2 md:h-2 bg-white/40 hover:bg-white/70'"
      >
        <!-- Filling progress bar for active item -->
        <div v-if="currentIndex === index" class="absolute top-0 left-0 h-full bg-white animate-progress" style="animation-duration: 12s;"></div>
      </button>
    </div>
  </div>
</template>

<style scoped>
@keyframes progress {
  from { width: 0%; }
  to { width: 100%; }
}
.animate-progress {
  animation: progress linear forwards;
}
</style>