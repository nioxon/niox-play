<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Hls from 'hls.js'
import { useAdsEngine } from '@/store/adsEngine'
import MasalaService from '@/services/masala.service'
import ContentService from '@/services/ContentService'
import { useAuth } from '@/store/useAuth'
import { resolveMediaUrl } from '@/store/api'

const route = useRoute()
const router = useRouter()
const { userId } = useAuth()

const episodes = ref([])
const currentIndex = ref(0)
const currentShort = computed(() => episodes.value[currentIndex.value] || {})
const isLoading = ref(true)
const isVideoBuffering = ref(true)

const decodeHtml = (html) => {
  if (!html) return '';
  const txt = document.createElement('textarea');
  txt.innerHTML = html;
  return txt.value.replace(/<[^>]*>?/gm, ''); // Strip HTML tags
}

const fetchShortDetails = async (id) => {
  const response = await MasalaService.getMasalaDetails(id)
  const data = response?.Niox_Play_App || response?.data || response || {}
  const details = data.masala_details || data.masala || data.video || data
  const masalaName = details.masala_name || details.masala_title || details.title || details.video_title || details.movie_title || 'Masala'
  return {
    id: details.masala_id || details.id || details.video_id || id,
    masalaTitle: masalaName,
    title: details.episode_title || masalaName,
    image: resolveMediaUrl(details.masala_poster || details.masala_image || details.image || details.video_image || details.movie_poster || details.poster || details.slider_image),
    description: decodeHtml(details.masala_info || details.description || details.masala_description),
    videoUrl: details.video_url || details.masala_url || details.masala_video || details.url || details.video || details.trailer_url || '',
    seasonList: details.season_list || []
  }
}

const initializeFeed = async () => {
  isLoading.value = true
  isVideoBuffering.value = true
  try {
    const mainId = route.params.id
    const mainShort = await fetchShortDetails(mainId)
    
    let targetSeason = route.query.season
    let targetEpisode = route.query.episode

    // If no episode in query but seasons exist, default to first season
    if (!targetEpisode && mainShort.seasonList?.length > 0) {
      targetSeason = mainShort.seasonList[0].season_id
    }

    let isSeries = false

    // If we have a target season (either from query or defaulted), fetch its episodes
    if (targetSeason) {
      const epRes = await MasalaService.getMasalaEpisodes(userId.value || 1, targetSeason)
      const epList = Array.isArray(epRes?.Niox_Play_App) ? epRes.Niox_Play_App : []
      
      if (!targetEpisode && epList.length > 0) {
        targetEpisode = epList[0].episode_id || epList[0].video_id || epList[0].id
      }

      if (epList.length > 0) {
        isSeries = true
        episodes.value = epList.map((ep, idx) => ({
          id: mainId, // Keep main route ID for back navigation/url sync
          episodeId: ep.episode_id || ep.video_id || ep.id,
          seasonId: targetSeason,
          masalaTitle: mainShort.masalaTitle || mainShort.title,
          episodeNumber: ep.episode_number || (idx + 1),
          title: ep.episode_title || ep.video_title || `Episode ${idx + 1}`,
          image: resolveMediaUrl(ep.episode_image || ep.video_image || mainShort.image),
          videoUrl: ep.episode_url || ep.video_url || ep.masala_url || ep.url || ep.trailer_url || '',
          description: decodeHtml(ep.episode_info || ep.episode_description || ep.description || mainShort.description),
          seasonList: mainShort.seasonList
        }))

        const startIdx = episodes.value.findIndex(e => String(e.episodeId) === String(targetEpisode))
        if (startIdx > -1) {
          currentIndex.value = startIdx
        } else {
          currentIndex.value = 0
        }
      }
    }

    if (!isSeries) {
      const feedResponse = await MasalaService.getMasala(1, 'rand')
      const feedData = feedResponse?.Niox_Play_App || feedResponse?.data || feedResponse || {}
      const feedArray = Array.isArray(feedData) ? feedData : (feedData.masala || feedData.masala_list || feedData.data || [])
      
      const feedShorts = feedArray.map((m) => {
        const mName = m.masala_name || m.masala_title || m.video_title || m.title || m.movie_title || 'Masala'
        return {
          id: m.masala_id || m.id || m.video_id || m.movie_id,
          masalaTitle: mName,
          title: mName,
          image: resolveMediaUrl(m.masala_poster || m.masala_image || m.video_image || m.image),
          videoUrl: m.video_url || m.masala_url || m.masala_video || m.url || m.video || '',
          description: decodeHtml(m.masala_info || m.description || m.masala_description || '')
        }
      }).filter(m => String(m.id) !== String(mainShort.id))

      episodes.value = [mainShort, ...feedShorts]
      currentIndex.value = 0
    }
  } catch (error) {
    console.error('Failed to initialize feed:', error)
  } finally {
    isLoading.value = false
  }
}

// Player State
const videoRef = ref(null)
const isPlaying = ref(true)
const isMuted = ref(false) // Unmuted by default per user request
const slideDirection = ref('slide-up')
let hlsInstance = null

const handleVideoTap = () => {
  if (videoRef.value && isMuted.value) {
    isMuted.value = false
    videoRef.value.muted = false
    videoRef.value.volume = 1
  }
  togglePlay()
}

// Initialize Ads Engine
const { 
  isAdPlaying, 
  isAdLoading,
  adSkipCountdown, 
  adVideoRef, 
  currentAd, 
  isAdMuted,
  toggleAdMute,
  handleAdVideoClick,
  onAdTimeUpdate,
  onAdEnded,
  onAdError,
  startAd, 
  skipAd, 
  checkMidRoll, 
  resetAdTimer, 
  handleAdKeydown, 
  cleanupAds, 
  handleAdClick 
} = useAdsEngine('masala', {
  onAdStart: () => { 
    if (videoRef.value) videoRef.value.pause()
    isPlaying.value = false 
  },
  onAdEnd: () => { 
    if (videoRef.value && !isLoading.value) {
      videoRef.value.play().catch(() => {})
      isPlaying.value = true
      resetAdTimer(videoRef.value.currentTime)
    }
  }
})

const togglePlay = () => {
  if (!videoRef.value) return
  if (videoRef.value.paused) {
    videoRef.value.play().catch(() => { isPlaying.value = false })
    isPlaying.value = true
  } else {
    videoRef.value.pause()
    isPlaying.value = false
  }
}

const playCurrentVideo = () => {
  const src = resolveMediaUrl(currentShort.value?.videoUrl)
  const video = videoRef.value
  if (!src || !video) return
  
  // Prevent double loading race conditions
  if (video.__loadedSrc === src) return
  video.__loadedSrc = src
  isVideoBuffering.value = true

  const startPlayback = () => {
    if (!isAdPlaying.value && !isAdLoading.value) {
      video.muted = isMuted.value
      video.volume = 1
      const p = video.play()
      if (p !== undefined) {
        p.then(() => {
          isPlaying.value = true
          isMuted.value = video.muted
        }).catch((err) => {
          if (err.name === 'NotAllowedError') {
            // If browser blocks unmuted sound on direct cold-start, start playing muted
            video.muted = true
            isMuted.value = true
            video.play().catch(() => { isPlaying.value = false })
          } else {
            isPlaying.value = false
          }
        })
      }
    }
  }

  const isHls = src.includes('.m3u8')

  if (isHls && Hls.isSupported()) {
    if (hlsInstance) hlsInstance.destroy()
    hlsInstance = new Hls()
    hlsInstance.loadSource(src)
    hlsInstance.attachMedia(video)
    hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
      startPlayback()
    })
    hlsInstance.on(Hls.Events.ERROR, (e, data) => {
      if (data.fatal) isVideoBuffering.value = false
    })
  } else {
    // Native support (Safari for HLS, or standard MP4/WebM)
    video.src = src
    video.load()
    video.addEventListener('loadedmetadata', () => {
      startPlayback()
    }, { once: true })
    video.addEventListener('error', () => isVideoBuffering.value = false, { once: true })
  }

  // Set telemetry context and record stream view for monetization
  if (currentShort.value?.id) localStorage.setItem('niox_current_content_id', String(currentShort.value.id))
  if (currentShort.value?.title) localStorage.setItem('niox_current_content_title', String(currentShort.value.title))
  localStorage.setItem('niox_current_content_type', 'masala')

  ContentService.recordStreamView({
    content_id: currentShort.value?.id,
    title: currentShort.value?.title,
    type: 'masala',
    watch_seconds: 1
  })
}

const nextShort = () => {
  if (currentIndex.value < episodes.value.length - 1) {
    slideDirection.value = 'slide-up'
    currentIndex.value++
    updateRoute()
  }
}

const prevShort = () => {
  if (currentIndex.value > 0) {
    slideDirection.value = 'slide-down'
    currentIndex.value--
    updateRoute()
  }
}

const updateRoute = () => {
  // Keep the URL in sync without triggering a full page reload
  if (currentShort.value.episodeId && currentShort.value.seasonId) {
    router.replace({ path: `/masala-show/${currentShort.value.id}`, query: { episode: currentShort.value.episodeId, season: currentShort.value.seasonId } })
  } else {
    router.replace({ path: `/masala-show/${currentShort.value.id}` })
  }
}

// Master unified watcher: responds to new DOM refs OR new video URLs!
watch([videoRef, () => currentShort.value?.videoUrl], () => {
  if (videoRef.value && currentShort.value?.videoUrl) {
    playCurrentVideo()
  }
}, { flush: 'post' }) // Ensure the DOM transition has swapped the <video> elements before playing

// Watch for index changes to automatically play the new video
watch(currentIndex, async (newIdx) => {
  isPlaying.value = true
  isVideoBuffering.value = true
  resetAdTimer()
  
  // If the short lacks a videoUrl, fetch its details before playing
  if (!episodes.value[newIdx].videoUrl) {
    const details = await fetchShortDetails(episodes.value[newIdx].id)
    let updatedShort = { ...episodes.value[newIdx], ...details }

    // If it has seasons, fetch the first episode!
    if (updatedShort.seasonList?.length > 0) {
      const targetSeason = updatedShort.seasonList[0].season_id
      const epRes = await MasalaService.getMasalaEpisodes(userId.value || 1, targetSeason)
      const epList = Array.isArray(epRes?.Niox_Play_App) ? epRes.Niox_Play_App : []
      if (epList.length > 0) {
        const targetEp = epList[0]
        updatedShort.videoUrl = targetEp.episode_url || targetEp.video_url || targetEp.masala_url || targetEp.url || targetEp.trailer_url || updatedShort.videoUrl
        updatedShort.title = targetEp.episode_title || targetEp.video_title || updatedShort.title
        updatedShort.description = decodeHtml(targetEp.episode_info || targetEp.episode_description || targetEp.description || updatedShort.description)
        updatedShort.image = targetEp.episode_image || targetEp.video_image || updatedShort.image
      }
    }

    episodes.value[newIdx] = updatedShort
  }
})

const onTimeUpdate = () => {
  const video = videoRef.value
  if (video) checkMidRoll(video.currentTime)
}

// Touch (Swipe) Gestures
let touchStartY = 0
let touchEndY = 0

const handleTouchStart = (e) => {
  touchStartY = e.changedTouches[0].screenY
}

const handleTouchEnd = (e) => {
  touchEndY = e.changedTouches[0].screenY
  handleSwipe()
}

const handleSwipe = () => {
  const threshold = 50 // minimum distance to trigger a swipe
  if (touchStartY - touchEndY > threshold) {
    nextShort() // Swiped up
  } else if (touchEndY - touchStartY > threshold) {
    prevShort() // Swiped down
  }
}

// Keyboard Navigation
const handleKeydown = (e) => {
  if (handleAdKeydown(e)) return

  // Prevent DevTools and View Source shortcuts
  if (
    e.key === 'F12' ||
    (e.ctrlKey && e.shiftKey && ['i', 'I', 'j', 'J', 'c', 'C'].includes(e.key)) ||
    (e.ctrlKey && ['u', 'U'].includes(e.key)) ||
    (e.metaKey && e.altKey && ['i', 'I', 'j', 'J', 'c', 'C'].includes(e.key)) ||
    (e.metaKey && ['u', 'U'].includes(e.key))
  ) {
    e.preventDefault()
    return
  }

  if (e.key === 'ArrowDown') nextShort()
  if (e.key === 'ArrowUp') prevShort()
  if (e.key === ' ' || e.key === 'MediaPlayPause' || (e.key === 'Enter' && !['BUTTON', 'A', 'INPUT'].includes(e.target?.tagName))) {
    e.preventDefault()
    togglePlay()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  
  startAd()
  initializeFeed()
})

onUnmounted(() => {
  if (hlsInstance) hlsInstance.destroy()
  cleanupAds()
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div 
    class="fixed inset-0 z-[100] bg-black/95 backdrop-blur-3xl flex items-center justify-center font-sans select-none overflow-hidden touch-none" 
    @contextmenu.prevent
    @touchstart="handleTouchStart"
    @touchend="handleTouchEnd"
  >
    
    <!-- Back Button -->
    <button @click="router.back()" class="absolute top-6 left-4 md:left-8 z-50 text-white hover:text-orange-500 transition-all bg-black/40 hover:bg-black/60 p-3 rounded-full backdrop-blur-md">
      <svg class="w-6 h-6 md:w-8 md:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
    </button>

    <!-- TikTok / Reels Style Vertical Container (Fits any mobile screen 100dvh) -->
    <div 
      class="relative w-full h-[100dvh] md:max-w-[480px] md:h-[92vh] md:rounded-2xl bg-black overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.8)] md:border border-white/10 flex flex-col group"
    >
      <!-- Buffering Spinner -->
      <transition name="fade">
        <div v-if="isLoading" class="absolute inset-0 flex items-center justify-center pointer-events-none z-[160] bg-black/60 backdrop-blur-sm">
          <div class="w-12 h-12 border-4 border-white/20 border-t-orange-500 rounded-full animate-spin"></div>
        </div>
      </transition>

      <!-- Video Element: Full Screen Mobile Fit (No Placeholder Poster) -->
      <transition :name="slideDirection">
        <video 
          ref="videoRef"
          :key="currentShort.id"
          class="absolute inset-0 w-full h-full object-cover cursor-pointer bg-black"
          autoplay
          loop
          playsinline
          controlslist="nodownload"
          disablePictureInPicture
          :muted="isMuted"
          @click="handleVideoTap"
          @timeupdate="onTimeUpdate"
        ></video>
      </transition>
      
      <!-- Ad Overlay -->
      <transition name="fade">
        <div v-if="isAdPlaying" class="absolute inset-0 z-[150] bg-black flex items-center justify-center pointer-events-auto">
          <video 
            v-if="currentAd?.url && !/\.(jpg|jpeg|png|webp|gif|avif)($|\?)/i.test(currentAd.url) && !currentAd.url.includes('placeholder')"
            ref="adVideoRef" 
            preload="auto"
            playsinline 
            @timeupdate="onAdTimeUpdate"
            @ended="onAdEnded"
            @error="onAdError"
            @click.stop="handleAdVideoClick"
            class="w-full h-full object-cover md:object-contain cursor-pointer bg-black"
          ></video>
          <img 
            v-else-if="currentAd?.url && !currentAd.url.includes('placeholder')"
            :src="currentAd.url"
            alt="Ad Banner"
            class="w-full h-full object-contain cursor-pointer"
            @click.stop="handleAdClick"
          />

          <!-- Audio Control: Tap to Unmute / Mute Toggle -->
          <button 
            v-if="currentAd?.url && !currentAd.url.includes('.jpg') && !currentAd.url.includes('.png') && !currentAd.url.includes('.jpeg') && !currentAd.url.includes('.webp') && !currentAd.url.includes('placeholder')"
            @click.stop="toggleAdMute"
            class="absolute top-6 right-4 md:right-8 z-[165] flex items-center gap-2 bg-black/60 hover:bg-black/80 text-white text-xs md:text-sm font-bold px-3.5 py-2 rounded-full border border-white/20 backdrop-blur-md shadow-xl transition-all hover:scale-105 active:scale-95"
            :class="isAdMuted ? 'animate-pulse border-amber-400/60 bg-amber-500/20 text-amber-300' : 'text-white/90'"
          >
            <svg v-if="isAdMuted" class="w-4 h-4 md:w-5 md:h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
            </svg>
            <svg v-else class="w-4 h-4 md:w-5 md:h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            </svg>
            <span>{{ isAdMuted ? 'Tap to Unmute' : 'Mute' }}</span>
          </button>
          <!-- YouTube-Style Multi-Ad Pod Indicator Badge -->
          <div class="absolute top-6 left-4 md:left-8 flex items-center gap-2 z-[160]">
            <div class="bg-amber-400 text-black text-xs font-black px-2.5 py-1 rounded-md uppercase tracking-wider shadow-lg flex items-center gap-1.5">
              <span>Ad {{ currentAd?.podIndex || 1 }} of {{ currentAd?.totalAds || 1 }}</span>
            </div>
            <div v-if="currentAd?.sponsorTag" class="bg-black/70 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1 rounded-md border border-white/20">
              {{ currentAd.sponsorTag }}
            </div>
          </div>
          <div v-if="currentAd" class="absolute bottom-[110px] md:bottom-[130px] left-4 md:left-8 z-[160] max-w-[280px] md:max-w-sm pointer-events-auto cursor-pointer group" @click.stop="handleAdClick">
            <div class="bg-black/60 hover:bg-black/80 backdrop-blur-md rounded-xl p-4 border border-white/10 hover:border-white/30 shadow-2xl transition-all">
              <div class="flex items-center justify-between mb-1">
                <div class="text-yellow-500 text-[10px] font-black uppercase tracking-widest">{{ currentAd.sponsorTag || 'Sponsored' }}</div>
                <div class="text-blue-400 text-[10px] font-bold uppercase tracking-wider flex items-center opacity-80 group-hover:opacity-100 transition-opacity">
                  {{ currentAd.ctaText || 'Learn More' }} <svg class="w-3 h-3 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
                </div>
              </div>
              <h3 class="text-white font-bold text-sm md:text-base drop-shadow-md">{{ currentAd.title }}</h3>
              <p class="text-gray-300 text-xs mt-1 line-clamp-2 drop-shadow-md">{{ currentAd.description }}</p>
            </div>
          </div>
          <button v-if="adSkipCountdown === 0" @click.stop="skipAd" class="absolute bottom-24 right-4 md:right-8 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/30 text-white px-6 py-2 md:px-8 md:py-3 rounded-full font-bold transition-all flex items-center shadow-[0_0_20px_rgba(0,0,0,0.5)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] hover:scale-105">
            Skip Ad <svg class="w-4 h-4 ml-2" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"></path></svg>
          </button>
          <div v-else class="absolute bottom-24 right-4 md:right-8 bg-black/40 backdrop-blur-md border border-white/10 text-white/90 px-6 py-2 md:px-8 md:py-3 rounded-full font-medium shadow-lg select-none">
            Skip in {{ adSkipCountdown }}s
          </div>
        </div>
      </transition>

      <!-- Play/Pause Indicator (Fades out when playing) -->
      <div v-if="!isPlaying" class="absolute inset-0 flex items-center justify-center z-20 bg-black/20 pointer-events-none group">
        <!-- Ambient Glow -->
        <div class="absolute w-20 h-20 bg-orange-500/30 rounded-full blur-2xl group-hover:scale-150 transition-all duration-500"></div>
        <!-- Glassmorphism Button -->
        <div class="relative z-10 flex items-center justify-center w-20 h-20 bg-white/10 hover:bg-white/20 backdrop-blur-2xl border border-white/10 hover:border-orange-500/50 rounded-full transition-all duration-300 hover:scale-110 shadow-[0_8px_30px_rgba(0,0,0,0.5)] group-hover:shadow-[0_0_40px_rgba(249,115,22,0.6)]">
          <svg class="w-10 h-10 text-white ml-1.5 transition-transform duration-300 group-hover:scale-110 drop-shadow-md" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
        </div>
      </div>

      <!-- UI Overlay: Masala Name & Episode Details ONLY (No Like Button, No Soundtrack Details) -->
      <div class="absolute inset-0 pointer-events-none flex flex-col justify-end pb-8 px-4 md:px-6 z-30 bg-gradient-to-t from-black/95 via-black/30 to-transparent">
        <div class="text-white w-full pr-2">
          <!-- Masala Name & Episode Number Badge -->
          <div class="flex items-center gap-2 mb-1.5 flex-wrap">
            <h2 class="text-base md:text-lg font-black tracking-wide text-white drop-shadow-md">
              {{ currentShort.masalaTitle || currentShort.title }}
            </h2>
            <span v-if="currentShort.episodeNumber" class="text-[11px] font-bold uppercase tracking-wider bg-orange-500 text-white px-2.5 py-0.5 rounded-full shadow-md">
              Episode {{ currentShort.episodeNumber }}
            </span>
          </div>

          <!-- Episode Title (if distinct from series name) -->
          <p v-if="currentShort.title && currentShort.title !== currentShort.masalaTitle" class="text-xs md:text-sm font-semibold text-orange-300/90 drop-shadow-md">
            {{ currentShort.title }}
          </p>

          <!-- Episode Description / Details -->
          <p v-if="currentShort.description" class="text-[12px] md:text-[13px] text-white/80 mt-1.5 line-clamp-3 drop-shadow-md leading-relaxed font-normal">
            {{ currentShort.description }}
          </p>
        </div>
      </div>

      <!-- Sound / Mute Toggle Button -->
      <button 
        @click.stop="isMuted = !isMuted; if (videoRef) { videoRef.muted = isMuted; if (!isMuted) videoRef.volume = 1; }" 
        class="absolute top-4 right-4 md:top-6 md:right-8 z-40 bg-black/40 hover:bg-black/60 p-2.5 rounded-full text-white backdrop-blur-md transition-all pointer-events-auto"
        :title="isMuted ? 'Unmute' : 'Mute'"
      >
        <svg v-if="isMuted" class="w-5 h-5 md:w-6 md:h-6 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
        </svg>
        <svg v-else class="w-5 h-5 md:w-6 md:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15.536 8.464a5 5 0 010 7.072M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </button>
    </div>
    
    <!-- Floating Desktop Up/Down Navigation Controls -->
    <div class="absolute right-8 md:right-12 xl:right-[calc(50%-320px)] top-1/2 -translate-y-1/2 flex-col space-y-6 hidden md:flex z-50">
      
      <!-- Previous Short (Up Arrow) -->
      <div class="relative group flex items-center justify-center transition-all duration-300" :class="currentIndex === 0 ? 'opacity-30 pointer-events-none' : ''">
        <div class="absolute w-12 h-12 md:w-16 md:h-16 bg-orange-500/20 rounded-full blur-xl group-hover:scale-150 group-hover:bg-orange-400/40 transition-all duration-500"></div>
        <div class="absolute w-14 h-14 md:w-[74px] md:h-[74px] rounded-full border border-orange-500/0 group-hover:border-orange-500/50 border-t-orange-400 opacity-0 group-hover:opacity-100 group-hover:animate-spin transition-all duration-700 pointer-events-none"></div>
        <button @click="prevShort" :disabled="currentIndex === 0" class="relative z-10 flex items-center justify-center w-12 h-12 md:w-16 md:h-16 bg-white/10 hover:bg-white/20 backdrop-blur-2xl border border-white/10 hover:border-orange-400/50 rounded-full transition-all duration-300 hover:scale-110 shadow-[0_8px_30px_rgba(0,0,0,0.5)] group-hover:shadow-[0_0_40px_rgba(249,115,22,0.6)]" title="Previous Short (Up Arrow)">
          <svg class="w-6 h-6 md:w-8 md:h-8 text-white transition-transform duration-300 group-hover:scale-110 drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 15l7-7 7 7"></path></svg>
        </button>
      </div>

      <!-- Next Short (Down Arrow) -->
      <div class="relative group flex items-center justify-center transition-all duration-300" :class="currentIndex === episodes.length - 1 ? 'opacity-30 pointer-events-none' : ''">
        <div class="absolute w-12 h-12 md:w-16 md:h-16 bg-orange-500/20 rounded-full blur-xl group-hover:scale-150 group-hover:bg-orange-400/40 transition-all duration-500"></div>
        <div class="absolute w-14 h-14 md:w-[74px] md:h-[74px] rounded-full border border-orange-500/0 group-hover:border-orange-500/50 border-t-orange-400 opacity-0 group-hover:opacity-100 group-hover:animate-spin transition-all duration-700 pointer-events-none"></div>
        <button @click="nextShort" :disabled="currentIndex === episodes.length - 1" class="relative z-10 flex items-center justify-center w-12 h-12 md:w-16 md:h-16 bg-white/10 hover:bg-white/20 backdrop-blur-2xl border border-white/10 hover:border-orange-400/50 rounded-full transition-all duration-300 hover:scale-110 shadow-[0_8px_30px_rgba(0,0,0,0.5)] group-hover:shadow-[0_0_40px_rgba(249,115,22,0.6)]" title="Next Short (Down Arrow)">
          <svg class="w-6 h-6 md:w-8 md:h-8 text-white transition-transform duration-300 group-hover:scale-110 drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"></path></svg>
        </button>
      </div>
      
    </div>
  </div>
</template>

<style scoped>
@keyframes heart-pop {
  0% { transform: scale(0); opacity: 1; }
  15% { transform: scale(1.2); opacity: 1; }
  30% { transform: scale(1); opacity: 1; }
  70% { transform: scale(1) translateY(0); opacity: 1; }
  100% { transform: scale(1.5) translateY(-40px); opacity: 0; }
}
.animate-heart-pop {
  animation: heart-pop 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
}
</style>