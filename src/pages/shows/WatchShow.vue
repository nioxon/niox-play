<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EpisodeDrawer from '@/components/shows/EpisodeDrawer.vue'
import Hls from 'hls.js'
import { useAdsEngine } from '@/store/adsEngine'
import ShowService from '@/services/show.service'
import { useAuth } from '@/store/useAuth'

const route = useRoute()
const router = useRouter()
const { userId } = useAuth()

const show = ref({})
const episodes = ref([])
const currentEpisode = ref({})
const isDrawerOpen = ref(false)

// Player State
const videoRef = ref(null)
const isPlaying = ref(false)
const isMuted = ref(false)
const volume = ref(1)
let previousVolume = 1
const progress = ref(0)
const currentTime = ref('00:00')
const totalTime = ref('00:00')
const showControls = ref(true)
const isWaiting = ref(true)
const isLoading = ref(true)
const centerAction = ref(null)
let hlsInstance = null

const leftRipples = ref([])
const rightRipples = ref([])

let controlsTimeout = null
let actionTimeout = null

// Initialize Ads Engine
const { isAdPlaying, adSkipCountdown, adVideoRef, currentAd, startAd, skipAd, checkMidRoll, resetAdTimer, handleAdKeydown, cleanupAds, handleAdClick } = useAdsEngine('show', {
  onAdStart: () => { 
    if (videoRef.value) videoRef.value.pause()
    isPlaying.value = false 
  },
  onAdEnd: () => { 
    if (videoRef.value && !isWaiting.value) {
      videoRef.value.play().catch(() => {})
      isPlaying.value = true
      resetAdTimer(videoRef.value.currentTime)
    }
  }
})

const showCenterAction = (action) => {
  centerAction.value = action
  clearTimeout(actionTimeout)
  actionTimeout = setTimeout(() => { centerAction.value = null }, 500)
}

const wakeControls = () => {
  showControls.value = true
  clearTimeout(controlsTimeout)
  controlsTimeout = setTimeout(() => {
    // Prevents controls from auto-hiding while the user is browsing the episode drawer
    if (isPlaying.value && !isDrawerOpen.value) showControls.value = false
  }, 3000)
}

watch(isDrawerOpen, (newVal) => {
  if (!newVal) wakeControls()
  else showControls.value = true
})

const togglePlay = () => {
  if (videoRef.value.paused) {
    videoRef.value.play().catch(() => { isPlaying.value = false })
    isPlaying.value = true
    showCenterAction('play')
  } else {
    videoRef.value.pause()
    isPlaying.value = false
    showCenterAction('pause')
  }
  wakeControls()
}

const playEpisode = (ep) => {
  currentEpisode.value = ep
  isDrawerOpen.value = false
  
  router.replace({ path: `/watch-show/${show.value.id}`, query: { episode: ep.id, season: route.query.season || 1 } })
  
  if (ep.videoUrl) {
    loadVideoSource(ep.videoUrl)
  } else {
    loadVideoSource('https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8')
  }
}

const loadVideoSource = (src) => {
  const video = videoRef.value
  if (!video || !src) return

  const isHls = src.includes('.m3u8')

  if (isHls && Hls.isSupported()) {
    if (hlsInstance) hlsInstance.destroy()
    hlsInstance = new Hls()
    hlsInstance.loadSource(src)
    hlsInstance.attachMedia(video)
    hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
      if (!isAdPlaying.value) {
        video.play().catch(() => { isPlaying.value = false })
        isPlaying.value = true
      }
    })
  } else {
    // Native support (Safari for HLS, or standard MP4/WebM)
    video.src = src
    video.load()
    video.addEventListener('loadedmetadata', () => {
      if (!isAdPlaying.value) {
        video.play().catch(() => { isPlaying.value = false })
        isPlaying.value = true
      }
    }, { once: true })
  }
}

const decodeHtml = (html) => {
  if (!html) return '';
  const txt = document.createElement('textarea');
  txt.innerHTML = html;
  return txt.value.replace(/<[^>]*>?/gm, ''); // Strip HTML tags
}

const fetchShowData = async () => {
  isLoading.value = true
  try {
    const showId = route.params.id
    const episodeId = route.query.episode
    let seasonId = route.query.season

    const showRes = await ShowService.getShowDetails(showId)
    const showData = showRes?.Niox_Play_App || {}
    show.value = {
      id: showData.show_id || showId,
      title: showData.show_title || ''
    }

    if (!seasonId) {
      const seasonRes = await ShowService.getSeasons(showId)
      const seasonData = seasonRes?.Niox_Play_App || []
      seasonId = seasonData.length > 0 ? (seasonData[0].season_id || 1) : 1
    }

    const epRes = await ShowService.getEpisodes(userId.value || 1, seasonId)
    const epData = epRes?.Niox_Play_App || []
    
    episodes.value = (Array.isArray(epData) ? epData : []).map((ep, index) => ({
      id: ep.episode_id || ep.video_id || index,
      episodeNumber: index + 1,
      title: ep.episode_title || ep.video_title || `Episode ${index + 1}`,
      duration: ep.episode_duration || ep.video_duration || '45m',
      image: ep.episode_image || ep.video_image || showData.show_image || '',
      description: decodeHtml(ep.episode_description || ep.description),
      videoUrl: ep.video_url || ep.episode_url || ''
    }))

    let targetEp = episodes.value.find(ep => String(ep.id) === String(episodeId))
    if (!targetEp && episodes.value.length > 0) targetEp = episodes.value[0]
    
    if (targetEp) playEpisode(targetEp)
  } catch (error) {
    console.error('Failed to fetch show data for playback:', error)
  } finally {
    isLoading.value = false
  }
}

const updateVolume = () => {
  if (!videoRef.value) return
  videoRef.value.volume = volume.value
  videoRef.value.muted = volume.value === 0
  isMuted.value = volume.value === 0
  if (volume.value > 0) previousVolume = volume.value
  wakeControls()
}

const toggleMute = () => {
  if (!videoRef.value) return
  videoRef.value.muted = !videoRef.value.muted
  isMuted.value = videoRef.value.muted
  if (isMuted.value) {
    previousVolume = volume.value || 1
    volume.value = 0
  } else {
    volume.value = previousVolume
    videoRef.value.volume = previousVolume
  }
  showCenterAction(isMuted.value ? 'mute' : 'unmute')
  wakeControls()
}

const toggleFullScreen = async () => {
  const el = document.documentElement
  const video = videoRef.value
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (el.requestFullscreen) await el.requestFullscreen()
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen()
      else if (video && video.webkitEnterFullscreen) video.webkitEnterFullscreen() // iOS fallback
      
      if (screen.orientation && screen.orientation.lock) {
        try { await screen.orientation.lock('landscape') } catch (e) { console.warn('Orientation lock failed:', e) }
      }
    } else {
      if (document.exitFullscreen) await document.exitFullscreen()
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen()
    }
  } catch (err) {
    console.warn('Fullscreen toggle failed:', err)
  }
}

const skip = (seconds) => {
  if (videoRef.value) videoRef.value.currentTime += seconds
  showCenterAction(seconds > 0 ? 'forward' : 'backward')
  wakeControls()
}

const addRipple = (event, side) => {
  const rect = event.currentTarget.getBoundingClientRect()
  const ripple = {
    id: Date.now(),
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  }

  const ripples = side === 'left' ? leftRipples : rightRipples
  ripples.value.push(ripple)

  setTimeout(() => {
    ripples.value.shift()
  }, 400) // Animation duration
}

const handleDblClick = (side, event) => {
  skip(side === 'left' ? -10 : 10)
  addRipple(event, side)
}

const formatTime = (timeInSeconds) => {
  const minutes = Math.floor(timeInSeconds / 60)
  const seconds = Math.floor(timeInSeconds % 60)
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
}

const onTimeUpdate = () => {
  const video = videoRef.value
  if (!video) return
  progress.value = (video.currentTime / video.duration) * 100
  currentTime.value = formatTime(video.currentTime)
  totalTime.value = formatTime(video.duration || 0)
}

const seek = (event) => {
  const rect = event.currentTarget.getBoundingClientRect()
  const clickPos = (event.clientX - rect.left) / rect.width
  videoRef.value.currentTime = clickPos * videoRef.value.duration
}

const handleFullscreenChange = () => {
  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    if (screen.orientation && screen.orientation.unlock) {
      try { screen.orientation.unlock() } catch (e) {}
    }
  }
}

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

  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
  
  switch(e.key.toLowerCase()) {
    case ' ':
    case 'k':
      e.preventDefault()
      togglePlay()
      break
    case 'arrowright':
      skip(10)
      break
    case 'arrowleft':
      skip(-10)
      break
    case 'arrowup':
      e.preventDefault()
      volume.value = Math.min(1, volume.value + 0.1)
      updateVolume()
      break
    case 'arrowdown':
      e.preventDefault()
      volume.value = Math.max(0, volume.value - 0.1)
      updateVolume()
      break
    case 'm':
      toggleMute()
      break
    case 'f':
      toggleFullScreen()
      break
  }
}

onMounted(() => {
  wakeControls()
  window.addEventListener('keydown', handleKeydown)
  
  // Start Pre-roll Ad immediately
  startAd()

  fetchShowData()
  document.addEventListener('fullscreenchange', handleFullscreenChange)
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
})

onUnmounted(() => {
  if (hlsInstance) hlsInstance.destroy()
  clearTimeout(controlsTimeout)
  clearTimeout(actionTimeout)
  cleanupAds()
  window.removeEventListener('keydown', handleKeydown)
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
  document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
})
</script>

<template>
  <div 
    class="fixed inset-0 z-[100] bg-black overflow-hidden flex items-center justify-center font-sans select-none" 
    @mousemove="wakeControls" 
    @mouseleave="showControls = false"
    @contextmenu.prevent
  >
    <!-- Main Video Element -->
    <video 
      ref="videoRef" 
      class="w-full h-full object-contain cursor-pointer" 
      controlslist="nodownload"
      disablePictureInPicture
      @waiting="isWaiting = true"
      @playing="isWaiting = false"
      @canplay="isWaiting = false"
      @timeupdate="onTimeUpdate" 
      @ended="isPlaying = false" 
    ></video>

    <!-- Ad Overlay -->
    <transition name="fade">
      <div v-if="isAdPlaying" class="absolute inset-0 z-[150] bg-black flex items-center justify-center pointer-events-auto">
        <video 
          ref="adVideoRef" 
          :src="currentAd?.url" 
          autoplay
          playsinline 
          @ended="skipAd"
          @click.stop="handleAdClick"
          class="w-full h-full object-cover md:object-contain cursor-pointer"
        ></video>
        <button v-if="adSkipCountdown === 0" @click="router.back()" class="absolute top-6 right-6 md:top-8 md:right-8 z-[160] text-white/70 hover:text-white transition-colors bg-black/40 hover:bg-black/60 p-2 md:p-3 rounded-full backdrop-blur-md">
          <svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
        <div class="absolute top-6 left-6 md:left-8 bg-yellow-500 text-black text-xs font-black px-2 py-1 rounded uppercase tracking-wider shadow-lg">
          Ad
        </div>
        <div v-if="currentAd" class="absolute bottom-6 left-6 md:bottom-8 md:left-8 z-[160] max-w-[280px] md:max-w-sm pointer-events-auto cursor-pointer group" @click.stop="handleAdClick">
          <div class="bg-black/60 hover:bg-black/80 backdrop-blur-md rounded-xl p-4 border border-white/10 hover:border-white/30 shadow-2xl transition-all">
            <div class="flex items-center justify-between mb-1">
              <div class="text-yellow-500 text-[10px] font-black uppercase tracking-widest">Sponsored</div>
              <div class="text-blue-400 text-[10px] font-bold uppercase tracking-wider flex items-center opacity-80 group-hover:opacity-100 transition-opacity">
                Learn More <svg class="w-3 h-3 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
              </div>
            </div>
            <h3 class="text-white font-bold text-sm md:text-base drop-shadow-md">{{ currentAd.title }}</h3>
            <p class="text-gray-300 text-xs mt-1 line-clamp-2 drop-shadow-md">{{ currentAd.description }}</p>
          </div>
        </div>
        <button v-if="adSkipCountdown === 0" @click.stop="skipAd" class="absolute bottom-8 right-6 md:bottom-12 md:right-12 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/30 text-white px-6 py-2 md:px-8 md:py-3 rounded-full font-bold transition-all flex items-center shadow-[0_0_20px_rgba(0,0,0,0.5)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] hover:scale-105">
          Skip Ad <svg class="w-4 h-4 ml-2" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"></path></svg>
        </button>
        <div v-else class="absolute bottom-8 right-6 md:bottom-12 md:right-12 bg-black/40 backdrop-blur-md border border-white/10 text-white/90 px-6 py-2 md:px-8 md:py-3 rounded-full font-medium shadow-lg select-none">
          Skip in {{ adSkipCountdown }}s
        </div>
      </div>
    </transition>

    <!-- Double Tap / Click Zones -->
    <div class="absolute inset-0 z-10 flex cursor-pointer touch-manipulation">
      <div class="w-1/3 h-full relative overflow-hidden" @click="togglePlay" @dblclick="handleDblClick('left', $event)">
        <div 
          v-for="ripple in leftRipples" 
          :key="ripple.id" 
          class="absolute bg-white/40 rounded-full animate-ripple pointer-events-none"
          :style="{ left: ripple.x + 'px', top: ripple.y + 'px' }"
        ></div>
      </div>
      <div class="w-1/3 h-full" @click="togglePlay"></div>
      <div class="w-1/3 h-full relative overflow-hidden" @click="togglePlay" @dblclick="handleDblClick('right', $event)">
        <div 
          v-for="ripple in rightRipples" 
          :key="ripple.id" 
          class="absolute bg-white/40 rounded-full animate-ripple pointer-events-none"
          :style="{ left: ripple.x + 'px', top: ripple.y + 'px' }"
        ></div>
      </div>
    </div>

    <!-- Buffering Spinner -->
    <transition name="fade">
      <div v-if="isWaiting || isLoading" class="absolute inset-0 flex items-center justify-center pointer-events-none z-40 bg-black/40 backdrop-blur-sm">
        <div class="w-16 h-16 md:w-20 md:h-20 border-4 border-white/20 border-t-blue-500 rounded-full animate-spin"></div>
      </div>
    </transition>

    <!-- Center Action Icon -->
    <transition name="pop">
      <div v-if="centerAction" class="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
        <div class="bg-black/40 backdrop-blur-xl rounded-full p-5 md:p-8 text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.3)]">
          <svg v-if="centerAction === 'play'" class="w-12 h-12 md:w-16 md:h-16" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
          <svg v-else-if="centerAction === 'pause'" class="w-12 h-12 md:w-16 md:h-16" fill="currentColor" viewBox="0 0 20 20"><path d="M6 4h3v12H6V4zm5 0h3v12h-3V4z"></path></svg>
          <svg v-else-if="centerAction === 'forward'" class="w-12 h-12 md:w-16 md:h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M11.933 12.8a1 1 0 000-1.6L6.6 7.2A1 1 0 005 8v8a1 1 0 001.6.8l5.333-4zM20 8h-2v8h2V8z"></path></svg>
          <svg v-else-if="centerAction === 'backward'" class="w-12 h-12 md:w-16 md:h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0019 16V8a1 1 0 00-1.6-.8l-5.333 4zM4 8h2v8H4V8z"></path></svg>
          <svg v-else-if="centerAction === 'mute'" class="w-12 h-12 md:w-16 md:h-16 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" clip-rule="evenodd"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"></path></svg>
          <svg v-else-if="centerAction === 'unmute'" class="w-12 h-12 md:w-16 md:h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
        </div>
      </div>
    </transition>

    <!-- Controls Overlay (Always present, pointer-events-none) -->
    <div class="absolute inset-0 flex flex-col justify-between pointer-events-none z-30 overflow-hidden">
      
      <!-- Top Bar -->
      <transition name="slide-down">
        <div v-show="showControls" class="w-full bg-gradient-to-b from-black/80 to-transparent p-6 md:p-8 flex items-center justify-between pointer-events-auto">
          <button @click="router.back()" class="text-white hover:text-blue-500 transition-all hover:scale-110 flex items-center group">
            <svg class="w-8 h-8 md:w-10 md:h-10 mr-3 md:mr-5 transform group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
            <div class="flex flex-col text-left">
              <span class="text-xs md:text-sm font-bold text-blue-500 uppercase tracking-widest mb-0.5">S1 E{{ currentEpisode.episodeNumber }} &bull; {{ currentEpisode.title }}</span>
              <h2 class="text-lg md:text-2xl font-black tracking-wide drop-shadow-lg">{{ show.title }}</h2>
            </div>
          </button>
          <div class="flex items-center space-x-6 text-white/80">
            <button class="hover:text-white hover:scale-110 transition-transform"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9"></path></svg></button>
          </div>
        </div>
      </transition>

      <!-- Bottom Bar -->
      <transition name="slide-up">
        <div v-show="showControls" class="w-full bg-gradient-to-t from-black/90 via-black/40 to-transparent p-6 md:p-8 pt-24 pointer-events-auto">
          
          <!-- Custom Progress Bar -->
          <div class="relative w-full h-1.5 md:h-2 bg-white/20 rounded-full mb-6 cursor-pointer group hover:h-2 md:hover:h-2.5 transition-all duration-300" @click="seek">
            <div class="absolute top-0 left-0 h-full bg-blue-500 rounded-full transition-all duration-150 shadow-[0_0_15px_rgba(59,130,246,0.6)]" :style="{ width: progress + '%' }"></div>
            <div class="absolute top-1/2 -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-[0_0_15px_rgba(255,255,255,1)]" :style="{ left: progress + '%' }"></div>
          </div>

          <!-- Player Controls -->
          <div class="flex items-center justify-between text-white w-full">
            
            <!-- Left Side Controls -->
            <div class="flex items-center gap-4 md:gap-6 flex-1 justify-start">
              <button @click="skip(-10)" class="hover:text-white/70 hover:scale-110 transition-all hidden md:block">
                <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0019 16V8a1 1 0 00-1.6-.8l-5.333 4zM4 8h2v8H4V8z"></path></svg>
              </button>
              <button @click="skip(10)" class="hover:text-white/70 hover:scale-110 transition-all hidden md:block">
                <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11.933 12.8a1 1 0 000-1.6L6.6 7.2A1 1 0 005 8v8a1 1 0 001.6.8l5.333-4zM20 8h-2v8h2V8z"></path></svg>
              </button>

              <!-- Volume Control Group -->
              <div class="flex items-center group relative">
                <button @click="toggleMute" class="hover:text-white/70 hover:scale-110 transition-all z-10">
                  <svg v-if="!isMuted && volume >= 0.5" class="w-7 h-7 md:w-8 md:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                  <svg v-else-if="!isMuted && volume > 0" class="w-7 h-7 md:w-8 md:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                  <svg v-else class="w-7 h-7 md:w-8 md:h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" clip-rule="evenodd"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"></path></svg>
                </button>
                <div class="w-0 opacity-0 overflow-hidden group-hover:w-20 group-hover:opacity-100 transition-all duration-300 ease-out flex items-center ml-0 group-hover:ml-3">
                  <input 
                    type="range" 
                    min="0" 
                    max="1" 
                    step="0.05" 
                    v-model.number="volume"
                    @input="updateVolume"
                    class="w-full h-1.5 bg-white/30 rounded-full cursor-pointer accent-blue-500 outline-none"
                  />
                </div>
              </div>

              <span class="text-sm md:text-base font-bold tracking-wider font-mono text-gray-300 ml-2 drop-shadow-md hidden sm:block">{{ currentTime }} <span class="text-gray-500 mx-1">/</span> {{ totalTime }}</span>
            </div>

            <!-- Center Controls -->
            <div class="flex items-center justify-center flex-1 relative">
              <div class="relative group flex items-center justify-center">
                <!-- Ambient Glow -->
                <div class="absolute w-12 h-12 md:w-16 md:h-16 bg-blue-500/20 rounded-full blur-xl group-hover:scale-150 group-hover:bg-blue-400/50 transition-all duration-500"></div>
                
                <!-- Rotating Ring -->
                <div class="absolute w-14 h-14 md:w-[74px] md:h-[74px] rounded-full border border-blue-500/0 group-hover:border-blue-500/50 border-t-blue-400 opacity-0 group-hover:opacity-100 group-hover:animate-spin transition-all duration-700 pointer-events-none"></div>

                <!-- Glassmorphism Button -->
                <button @click="togglePlay" class="relative z-10 flex items-center justify-center w-12 h-12 md:w-16 md:h-16 bg-white/10 hover:bg-white/20 backdrop-blur-2xl border border-white/10 hover:border-blue-400/50 rounded-full transition-all duration-300 hover:scale-110 shadow-[0_8px_30px_rgba(0,0,0,0.5)] group-hover:shadow-[0_0_40px_rgba(59,130,246,0.6)]">
                  <svg v-if="!isPlaying" class="w-5 h-5 md:w-7 md:h-7 text-white ml-1 transition-transform duration-300 group-hover:scale-110 drop-shadow-md" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
                  <svg v-else class="w-5 h-5 md:w-7 md:h-7 text-white transition-transform duration-300 group-hover:scale-110 drop-shadow-md" fill="currentColor" viewBox="0 0 20 20"><path d="M6 4h3v12H6V4zm5 0h3v12h-3V4z"></path></svg>
                </button>
              </div>
            </div>

            <!-- Right Side Controls -->
            <div class="flex items-center justify-end gap-4 md:gap-6 flex-1">
              <button @click.stop="isDrawerOpen = true" class="font-bold text-sm md:text-base uppercase tracking-widest hover:text-white/70 hover:scale-105 transition-all border border-white/20 px-3 py-1.5 md:px-4 md:py-2 rounded-lg bg-white/10 backdrop-blur-md flex items-center">
                <svg class="w-4 h-4 md:w-5 md:h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h16M4 18h16"></path></svg>
                <span class="hidden sm:block">Episodes</span>
              </button>
              <button @click="toggleFullScreen" class="hover:text-blue-400 hover:scale-110 transition-all drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]">
                <svg class="w-7 h-7 md:w-8 md:h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"></path></svg>
              </button>
            </div>
          </div>
        </div>
      </transition>
    </div>

    <!-- Episode Drawer Component -->
    <EpisodeDrawer 
      v-model:isOpen="isDrawerOpen" 
      :episodes="episodes" 
      :current-episode-id="currentEpisode.id" 
      @select-episode="playEpisode" 
    />
  </div>
</template>

<style scoped>

</style>