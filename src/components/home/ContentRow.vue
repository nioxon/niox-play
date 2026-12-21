<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { postNioxData, getNetworkContext } from '@/store/api'

const props = defineProps({
  title: {
    type: String,
    required: true
  },
  items: {
    type: Array,
    required: true
  },
  isTop10: {
    type: Boolean,
    default: false
  },
  isContinueWatching: {
    type: Boolean,
    default: false
  },
  loading: {
    type: Boolean,
    default: false
  },
  routePrefix: {
    type: String,
    default: '/details'
  },
  watchPrefix: {
    type: String,
    default: '/watch'
  }
})

const rowRef = ref(null)

const router = useRouter()

const sendPosterAdTrack = (item, eventName) => {
  const storedUser = localStorage.getItem('niox_user')
  let phone = ''
  try { if (storedUser) phone = JSON.parse(storedUser).phone || '' } catch (e) {}
  const netContext = getNetworkContext()
  postNioxData('/ad_track', {
    campaign_id: String(item.campaignId || item.id),
    creative_id: item.creativeId ? String(item.creativeId) : null,
    event: eventName,
    event_type: eventName,
    placement_type: 'poster',
    delivery_channel: netContext.delivery_channel,
    network_type: netContext.network_type,
    is_local_bus: netContext.is_local_bus,
    bus_id: netContext.bus_id,
    seat_number: netContext.seat_number,
    user_phone: phone,
    device_type: /Mobile|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : 'desktop'
  }).catch(() => {})
}

const trackAdImpression = (item) => {
  if (!item || !item.isSponsored || item._impressionTracked) return
  item._impressionTracked = true
  sendPosterAdTrack(item, 'impression')
}

// Create a local reactive array for infinite scrolling
const displayItems = ref([])
watch(() => props.items, (newItems) => {
  displayItems.value = newItems.map((item, idx) => {
    if (item.isSponsored) trackAdImpression(item)
    return {
      ...item,
      _uid: `${item.id}-${idx}` // Guarantee unique keys
    }
  })
}, { immediate: true })

const handleItemClick = (item) => {
  if (item.isSponsored) {
    sendPosterAdTrack(item, 'click')
    const targetUrl = String(item.clickUrl || '').trim()
    if (/^https?:\/\//i.test(targetUrl)) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer')
    }
    return
  }
  router.push(getDetailsRoute(item))
}

const getDetailsRoute = (item) => {
  const targetId = item.slug || item.video_slug || item.series_slug || item.show_slug || item.id
  if (item.type === 'show') return `/shows/details/${targetId}`
  if (item.type === 'masala') return `/masala/details/${targetId}`
  if (item.type === 'movie') return `/movie/details/${targetId}`
  if (item.type === 'language') return `/movies?lang=${targetId}`
  if (item.type === 'genre') return `/movies?genre=${targetId}`
  return `${props.routePrefix}/${targetId}` // Fallback
}

const getWatchRoute = (item) => {
  if (item.isSponsored) {
    handleItemClick(item)
    return ''
  }
  const targetId = item.slug || item.video_slug || item.series_slug || item.show_slug || item.id
  if (item.type === 'show') return `/watch-show/${targetId}`
  if (item.type === 'masala') return `/masala-show/${targetId}`
  if (item.type === 'movie') return `/watch-movie/${targetId}`
  if (item.type === 'language') return `/movies?lang=${targetId}`
  if (item.type === 'genre') return `/movies?genre=${targetId}`
  return `${props.watchPrefix}/${targetId}` // Fallback
}

const scroll = (direction) => {
  if (rowRef.value) {
    const { scrollLeft, clientWidth } = rowRef.value
    const scrollTo = direction === 'left' ? scrollLeft - clientWidth : scrollLeft + clientWidth
    rowRef.value.scrollTo({ left: scrollTo, behavior: 'smooth' })
  }
}

let isFetching = false
const handleScroll = () => {
  // Do not infinite-scroll the "Top 10" row
  if (props.isTop10 || !rowRef.value || isFetching) return
  
  const { scrollLeft, scrollWidth, clientWidth } = rowRef.value
  // If scrolled within 1 viewport width of the end, append items
  if (scrollLeft + clientWidth >= scrollWidth - clientWidth) {
    isFetching = true
    const moreItems = props.items.map((item, idx) => ({
      ...item,
      _uid: `${item.id}-${displayItems.value.length + idx}` // Guarantee unique keys for duplicates
    }))
    displayItems.value.push(...moreItems)
    setTimeout(() => { isFetching = false }, 100) // Throttle fetching
  }
}
</script>

<template>
  <div class="group relative">
    <h2 class="text-lg md:text-[22px] font-bold mb-3 md:mb-4 text-gray-100 hover:text-white cursor-pointer transition-colors flex items-center">
      {{ title }} <span class="text-blue-500 font-black ml-2 opacity-0 group-hover:opacity-100 transition-all duration-300 transform -translate-x-2 group-hover:translate-x-0">></span>
    </h2>
    
    <!-- Navigation arrows -->
    <button v-if="!loading" @click="scroll('left')" class="absolute left-2 md:left-4 top-[55%] -translate-y-1/2 z-[70] bg-[#090a0f]/60 hover:bg-white/10 backdrop-blur-xl border border-white/10 p-2.5 md:p-3.5 rounded-full text-white opacity-0 group-hover:opacity-100 transition-all duration-300 hidden md:flex hover:scale-110 hover:shadow-[0_0_20px_rgba(255,255,255,0.15)] drop-shadow-2xl">
      <svg class="w-5 h-5 md:w-6 md:h-6 pr-0.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"></path></svg>
    </button>
    
    <button v-if="!loading" @click="scroll('right')" class="absolute right-2 md:right-4 top-[55%] -translate-y-1/2 z-[70] bg-[#090a0f]/60 hover:bg-white/10 backdrop-blur-xl border border-white/10 p-2.5 md:p-3.5 rounded-full text-white opacity-0 group-hover:opacity-100 transition-all duration-300 hidden md:flex hover:scale-110 hover:shadow-[0_0_20px_rgba(255,255,255,0.15)] drop-shadow-2xl">
      <svg class="w-5 h-5 md:w-6 md:h-6 pl-0.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"></path></svg>
    </button>

    <!-- Skeleton Loading -->
    <div v-if="loading" class="flex space-x-3 md:space-x-4 overflow-hidden pb-8 pt-4 -mx-4 px-4 md:mx-0 md:px-0 select-none pointer-events-none">
      <div 
        v-for="n in 8" 
        :key="'skeleton-' + n" 
        :class="[
          'flex-none relative',
          isTop10 
            ? 'w-32 md:w-48 lg:w-56 xl:w-64 h-32 md:h-48 lg:h-56 xl:h-64 mt-4 md:mt-6 lg:mt-8 flex items-end justify-end'
            : isContinueWatching 
              ? 'w-60 md:w-72 lg:w-80 aspect-video rounded-xl skeleton-card'
              : 'w-32 md:w-40 lg:w-48 xl:w-52 aspect-[2/3] rounded-xl skeleton-card'
        ]"
      >
        <div v-if="isTop10" class="w-[65%] aspect-[3/4] rounded-xl skeleton-card"></div>
      </div>
    </div>

    <!-- Row Content -->
    <div v-else ref="rowRef" @scroll="handleScroll" class="flex space-x-3 md:space-x-4 overflow-x-auto scrollbar-hide scroll-smooth pt-6 -mx-4 px-4 md:mx-0 md:px-0 snap-x snap-mandatory">
      <div 
        v-for="(item, index) in displayItems" 
        :key="item._uid" 
        tabindex="0"
        role="button"
        :aria-label="item.title || 'Open title'"
        @click="handleItemClick(item)"
        @keydown.enter.prevent="handleItemClick(item)"
        @keydown.space.prevent="handleItemClick(item)"
        :class="[
          'flex-none relative snap-center md:snap-align-none cursor-pointer transform transition-all duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] group/card hover:z-[60] focus:z-[60] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white',
          isTop10 
            ? 'w-32 md:w-48 lg:w-56 xl:w-64 h-32 md:h-48 lg:h-56 xl:h-64 mt-4 md:mt-6 lg:mt-8 flex items-end justify-end hover:-translate-y-2 focus:-translate-y-2' 
            : isContinueWatching
              ? 'w-60 md:w-72 lg:w-80 aspect-video rounded-xl overflow-hidden hover:scale-[1.15] focus:scale-[1.08] hover:shadow-[0_30px_60px_rgba(0,0,0,0.9)] bg-[#1a1c23] border border-white/5'
              : (item.type === 'language' || item.type === 'genre')
                ? 'w-40 md:w-48 lg:w-56 aspect-video rounded-xl overflow-hidden hover:scale-[1.05] focus:scale-[1.05] hover:shadow-[0_20px_40px_rgba(0,0,0,0.6)] bg-gradient-to-br from-blue-900/20 to-purple-900/20 border border-white/10'
                : 'w-32 md:w-40 lg:w-48 xl:w-52 aspect-[2/3] rounded-xl overflow-hidden hover:scale-[1.15] focus:scale-[1.08] hover:shadow-[0_30px_60px_rgba(0,0,0,0.9)] bg-[#1a1c23] border border-white/5'
        ]"
      >
        <!-- Top 10 Number Text -->
        <span 
          v-if="isTop10" 
          class="absolute left-0 md:-left-2 lg:-left-4 bottom-[-4px] md:bottom-[-8px] lg:bottom-[-12px] text-[70px] md:text-[96px] lg:text-[120px] leading-none font-black z-0 select-none tracking-tighter drop-shadow-2xl bg-gradient-to-b from-white via-gray-500 to-[#090a0f] bg-clip-text text-transparent" 
          style="-webkit-text-stroke: 3px rgba(255,255,255,0.4);"
        >
          {{ index + 1 }}
        </span>

        <!-- Inner Image Container -->
        <div 
          :class="[
            'relative overflow-hidden z-10 transition-all duration-300',
            isTop10 
              ? 'w-[65%] aspect-[3/4] rounded-md group-hover/card:shadow-[0_20px_40px_rgba(0,0,0,0.8)] group-hover/card:scale-110 bg-[#1a1c23]' 
              : 'w-full h-full'
          ]"
        >
          <!-- Sponsored Badge -->
          <div v-if="item.isSponsored" class="absolute top-2 left-2 z-30 bg-amber-400 text-black font-black text-[9px] px-2 py-0.5 rounded shadow-lg flex items-center gap-1">
            <span>✦</span> {{ item.match || 'SPONSORED' }}
          </div>

          <!-- Standard Poster Image with Shimmer & Fade In -->
          <SkeletonImage 
            v-if="item.type !== 'language' && item.type !== 'genre'" 
            :src="item.image" 
            :alt="item.title" 
            :aspect="isContinueWatching ? 'video' : 'custom'"
            custom-class="w-full h-full"
            :img-class="['w-full h-full object-cover transition-transform duration-500', !isTop10 && 'group-hover/card:scale-105']" 
            rounded="rounded-none"
          />
          
          <!-- Category Card Image & Text (Language/Genre) -->
          <template v-else>
            <SkeletonImage 
              :src="item.image" 
              :alt="item.title" 
              aspect="custom"
              custom-class="absolute inset-0 w-full h-full"
              img-class="w-full h-full object-cover opacity-40 transition-transform duration-700 group-hover/card:scale-110 group-hover/card:opacity-30" 
              rounded="rounded-none"
            />
            <div class="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-gradient-to-t from-[#090a0f]/80 via-transparent to-[#090a0f]/40 z-10">
              <h3 class="text-white font-black text-lg md:text-xl lg:text-2xl drop-shadow-[0_4px_8px_rgba(0,0,0,0.9)] tracking-wide group-hover/card:text-blue-400 transition-colors">{{ item.title }}</h3>
              <p class="text-gray-300 text-[10px] md:text-xs font-bold uppercase tracking-widest mt-2 opacity-0 group-hover/card:opacity-100 transition-all transform translate-y-2 group-hover/card:translate-y-0">Explore</p>
            </div>
          </template>

          <!-- Hotstar-Style Details Panel (Visible on Hover / TV Focus) -->
          <div v-if="item.type !== 'language' && item.type !== 'genre'" class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0f1014] via-[#0f1014]/95 to-transparent pt-12 pb-3 px-3 md:px-4 opacity-0 group-hover/card:opacity-100 group-focus-within/card:opacity-100 transition-opacity duration-300 flex flex-col justify-end z-20 pointer-events-none group-hover/card:pointer-events-auto group-focus-within/card:pointer-events-auto">
            <div class="translate-y-4 group-hover/card:translate-y-0 group-focus-within/card:translate-y-0 transition-transform duration-300 ease-out">
              <!-- Action Buttons -->
              <div class="flex items-center space-x-2 md:space-x-3 mb-2 md:mb-3 w-full">
                <button v-if="isTop10" @click.stop="router.push(getWatchRoute(item))" class="flex-none flex items-center justify-center bg-white text-black hover:bg-gray-200 rounded-full w-7 h-7 md:w-9 md:h-9 hover:scale-110 hover:shadow-[0_0_15px_rgba(255,255,255,0.4)] transition-all duration-300">
                  <svg class="w-3 h-3 md:w-4 md:h-4 ml-0.5" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
                </button>
                <button v-else-if="item.isSponsored" @click.stop="handleItemClick(item)" class="flex-1 flex items-center justify-center bg-amber-400 text-black hover:bg-amber-300 rounded px-2 py-1.5 md:px-0 md:py-2 font-black text-[10px] md:text-[13px] hover:scale-[1.05] shadow-lg transition-all duration-300">
                  <svg class="w-3 h-3 md:w-4 md:h-4 mr-1" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
                  {{ item.year || 'Learn More' }}
                </button>
                <button v-else @click.stop="router.push(getWatchRoute(item))" class="flex-1 flex items-center justify-center bg-white text-black hover:bg-gray-200 rounded px-2 py-1.5 md:px-0 md:py-2 font-black text-[10px] md:text-[13px] hover:scale-[1.05] hover:shadow-[0_0_15px_rgba(255,255,255,0.4)] transition-all duration-300">
                  <svg class="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-1.5" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
                  {{ isContinueWatching ? 'Resume' : 'Watch Now' }}
                </button>
                <button v-if="!item.isSponsored" class="flex-none flex items-center justify-center bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/10 hover:border-white/30 text-white hover:scale-110 transition-all duration-300 shadow-[0_4px_10px_rgba(0,0,0,0.3)]" :class="isTop10 ? 'rounded-full w-7 h-7 md:w-9 md:h-9' : 'rounded p-1.5 md:p-2'">
                  <svg class="w-3 h-3 md:w-5 md:h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"></path></svg>
                </button>
              </div>
              <p class="text-white font-black text-xs md:text-sm line-clamp-1 tracking-wide">{{ item.title }}</p>
              <div class="flex items-center space-x-1.5 md:space-x-2 mt-1 md:mt-1.5 text-[8px] md:text-[10px] font-bold text-gray-300 uppercase tracking-wider">
                <span :class="item.isSponsored ? 'text-amber-400 font-extrabold' : 'text-green-400'">{{ item.match || 'New' }}</span>
                <span class="w-1 h-1 rounded-full bg-gray-500"></span>
                <span>{{ item.year || '2026' }}</span>
              </div>
            </div>
          </div>
          
          <!-- Continue Watching Progress Bar -->
          <div v-if="isContinueWatching" class="absolute bottom-0 left-0 w-full h-1 bg-gray-600/60 z-20">
            <div class="h-full bg-blue-500" :style="{ width: item.progress || '45%' }"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>