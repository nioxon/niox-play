<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EpisodeDrawer from '@/components/shows/EpisodeDrawer.vue'
import Hls from 'hls.js'
import { useAdsEngine } from '@/store/adsEngine'
import ShowService from '@/services/show.service'
import { useAuth } from '@/store/useAuth'
import ContentService from '@/services/ContentService'
import { resolveMediaUrl } from '@/store/api'

const route = useRoute()
const router = useRouter()
const { userId } = useAuth()

const show = ref({})
const episodes = ref([])
const currentEpisode = ref({})
const isDrawerOpen = ref(false)

// Next Episode / Recommendations Overlay State
const showNextEpisodeOverlay = ref(false)
const showRecommendationsOverlay = ref(false)
const autoplayCountdown = ref(8)
const autoplayEnabled = ref(localStorage.getItem('niox_autoplay_next') !== 'false')
const recommendations = ref([])
let autoplayTimer = null

const resolvedSeasonId = ref(null)
const currentSeasonData = ref([])

const toggleAutoplaySetting = () => {
  autoplayEnabled.value = !autoplayEnabled.value
  localStorage.setItem('niox_autoplay_next', String(autoplayEnabled.value))
}

watch(autoplayEnabled, (newVal) => {
  if (!newVal) {
    clearInterval(autoplayTimer)
  }
})

const nextEpisode = computed(() => {
  if (episodes.value.length === 0 || !currentEpisode.value.id) return null
  const currentIndex = episodes.value.findIndex(ep => String(ep.id) === String(currentEpisode.value.id))
  if (currentIndex !== -1 && currentIndex < episodes.value.length - 1) {
    return episodes.value[currentIndex + 1]
  }
  return null
})

const playNextEpisode = () => {
  clearInterval(autoplayTimer)
  showNextEpisodeOverlay.value = false
  if (nextEpisode.value) {
    playEpisode(nextEpisode.value)
  }
}

const cancelAutoplay = () => {
  clearInterval(autoplayTimer)
  showNextEpisodeOverlay.value = false
}

const handleVideoEnded = async () => {
  isPlaying.value = false
  if (nextEpisode.value) {
    // Show next episode autoplay countdown overlay
    showNextEpisodeOverlay.value = true
    autoplayCountdown.value = 8
    
    clearInterval(autoplayTimer)
    if (autoplayEnabled.value) {
      autoplayTimer = setInterval(() => {
        if (autoplayCountdown.value > 1) {
          autoplayCountdown.value--
        } else {
          clearInterval(autoplayTimer)
          showNextEpisodeOverlay.value = false
          playNextEpisode()
        }
      }, 1000)
    }
  } else {
    // Last episode! Show recommendations
    showRecommendationsOverlay.value = true
    if (recommendations.value.length === 0) {
      try {
        const [movieRes, showRes] = await Promise.all([
          ContentService.getMovies(1),
          ContentService.getShows(1)
        ])
        const moviesList = movieRes?.Niox_Play_App?.movies || []
        const showsList = showRes?.Niox_Play_App?.shows || []
        
        // Merge and take 4 random items
        const rawRecs = [...moviesList, ...showsList]
        recommendations.value = rawRecs
          .filter(item => String(item.movie_id || item.show_id || item.id) !== String(show.value.id))
          .sort(() => 0.5 - Math.random())
          .slice(0, 4)
          .map(item => ({
            id: item.movie_id || item.show_id || item.id,
            title: item.movie_title || item.show_title || item.video_title || item.title || 'Untitled',
            image: item.movie_poster || item.show_poster || item.video_image || item.image || '/assets/placeholder.png',
            type: item.movie_id ? 'movie' : 'show'
          }))
      } catch (e) {
        console.warn('Failed to load related recommendations:', e)
      }
    }
  }
}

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
} = useAdsEngine('show', {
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
  showNextEpisodeOverlay.value = false
  showRecommendationsOverlay.value = false
  clearInterval(autoplayTimer)
  
  // Dynamic SEO friendly URLs
  const showSlugOrId = show.value.slug || show.value.id
  const epSlugOrId = ep.slug || ep.id
  
  // Format season slug if possible
  let seasonSlug = route.query.season || 'season-1'
  if (currentSeasonData.value && currentSeasonData.value.length > 0) {
    const activeSeason = currentSeasonData.value.find(s => String(s.season_id) === String(resolvedSeasonId.value))
    if (activeSeason) {
      seasonSlug = activeSeason.season_name.toLowerCase().replace(/[^a-z0-9]/g, '-')
    }
  }

  router.replace({ 
    path: `/watch-show/${showSlugOrId}`, 
    query: { episode: epSlugOrId, season: seasonSlug } 
  })
  
  if (show.value.id) localStorage.setItem('niox_current_content_id', String(show.value.id))
  if (show.value.title) localStorage.setItem('niox_current_content_title', String(show.value.title))
  localStorage.setItem('niox_current_content_type', 'series')

  ContentService.recordStreamView({
    content_id: show.value.id,
    title: show.value.title,
    slug: show.value.slug,
    type: 'series',
    watch_seconds: 1
  })
  
  if (ep.videoUrl) {
    loadVideoSource(ep.videoUrl)
  } else {
    loadVideoSource('https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8')
  }
}

const loadVideoSource = (rawSrc) => {
  const video = videoRef.value
  const src = resolveMediaUrl(rawSrc)
  if (!video || !src) return

  const isHls = /\.m3u8($|\?)/i.test(src)

  if (isHls && Hls.isSupported()) {
    if (hlsInstance) hlsInstance.destroy()
    video.removeAttribute('src')
    hlsInstance = new Hls({ enableWorker: true })
    hlsInstance.loadSource(src)
    hlsInstance.attachMedia(video)
    hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
      if (!isAdPlaying.value && !isAdLoading.value) {
        video.play().catch(() => { isPlaying.value = false })
        isPlaying.value = true
      }
    })
    hlsInstance.on(Hls.Events.ERROR, (e, data) => {
      if (!data?.fatal) return
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        hlsInstance.startLoad()
      } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        hlsInstance.recoverMediaError()
      } else {
        isWaiting.value = false
      }
    })
  } else {
    // Native support (Safari for HLS, or standard MP4/WebM)
    video.src = src
    video.load()
    video.addEventListener('loadedmetadata', () => {
      if (!isAdPlaying.value && !isAdLoading.value) {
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
      slug: showData.show_slug || '',
      title: showData.show_name || showData.show_title || showData.title || ''
    }

    const seasonRes = await ShowService.getSeasons(show.value.id)
    currentSeasonData.value = seasonRes?.Niox_Play_App || []

    if (seasonId) {
      // Try to find season by ID
      let foundSeason = currentSeasonData.value.find(s => String(s.season_id) === String(seasonId))
      // Try to find season by slug/name match
      if (!foundSeason) {
        foundSeason = currentSeasonData.value.find(s => {
          const normName = s.season_name.toLowerCase().replace(/[^a-z0-9]/g, '-')
          const normInput = String(seasonId).toLowerCase().replace(/[^a-z0-9]/g, '-')
          return normName === normInput || normName.includes(normInput) || normInput.includes(normName)
        })
      }
      if (foundSeason) {
        resolvedSeasonId.value = foundSeason.season_id
      }
    }

    if (!resolvedSeasonId.value && currentSeasonData.value.length > 0) {
      resolvedSeasonId.value = currentSeasonData.value[0].season_id
    }

    const epRes = await ShowService.getEpisodes(userId.value || 1, resolvedSeasonId.value || 1)
    const epData = epRes?.Niox_Play_App || []
    
    episodes.value = (Array.isArray(epData) ? epData : []).map((ep, index) => ({
      id: ep.episode_id || ep.video_id || index,
      slug: ep.slug || ep.episode_slug || ep.video_slug || '',
      episodeNumber: index + 1,
      title: ep.episode_title || ep.video_title || `Episode ${index + 1}`,
      duration: ep.episode_duration || ep.video_duration || '45m',
      image: ep.episode_image || ep.video_image || showData.show_image || '',
      description: decodeHtml(ep.episode_description || ep.description),
      videoUrl: ep.video_url || ep.episode_url || ''
    }))

    let targetEp = episodes.value.find(ep => String(ep.id) === String(episodeId) || (ep.slug && String(ep.slug) === String(episodeId)))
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
  
  checkMidRoll(video.currentTime)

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
    case 'mediaplaypause':
      e.preventDefault()
      togglePlay()
      break
    case 'enter':
      if (!['BUTTON', 'A', 'SELECT'].includes(e.target?.tagName)) {
        e.preventDefault()
        togglePlay()
      }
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

onMounted(async () => {
  wakeControls()
  window.addEventListener('keydown', handleKeydown)
  document.addEventListener('fullscreenchange', handleFullscreenChange)
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange)

  await fetchShowData()
  startAd()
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
      crossorigin="anonymous"
      @waiting="isWaiting = true"
      @playing="isWaiting = false"
      @canplay="isWaiting = false"
      @timeupdate="onTimeUpdate" 
      @ended="handleVideoEnded" 
    ></video>

    <!-- Ad Pre-Roll Loading Screen (Zero Placeholder, Solid Cinema Dark) -->
    <transition name="fade">
      <div v-if="isAdLoading" class="absolute inset-0 z-[150] bg-black flex flex-col items-center justify-center pointer-events-auto">
        <div class="relative w-12 h-12 md:w-16 md:h-16">
          <div class="absolute inset-0 rounded-full border-4 border-amber-500/20 animate-ping"></div>
          <div class="w-full h-full rounded-full border-4 border-t-amber-500 border-r-transparent border-b-amber-500 border-l-transparent animate-spin"></div>
        </div>
      </div>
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
          v-if="currentAd?.url && !currentAd.url.includes('.jpg') && !currentAd.url.includes('.png') && !currentAd.url.includes('.jpeg') && !currentAd.url.includes('.webp')"
          @click.stop="toggleAdMute"
          class="absolute top-6 right-16 md:top-8 md:right-20 z-[165] flex items-center gap-2 bg-black/60 hover:bg-black/80 text-white text-xs md:text-sm font-bold px-3.5 py-2 rounded-full border border-white/20 backdrop-blur-md shadow-xl transition-all hover:scale-105 active:scale-95"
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

        <button v-if="adSkipCountdown === 0" @click="router.back()" class="absolute top-6 right-6 md:top-8 md:right-8 z-[160] text-white/70 hover:text-white transition-colors bg-black/40 hover:bg-black/60 p-2 md:p-3 rounded-full backdrop-blur-md">
          <svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>
        <!-- YouTube-Style Multi-Ad Pod Indicator Badge -->
        <div class="absolute top-6 left-6 md:left-8 flex items-center gap-2 z-[160]">
          <div class="bg-amber-400 text-black text-xs font-black px-2.5 py-1 rounded-md uppercase tracking-wider shadow-lg flex items-center gap-1.5">
            <span>Ad {{ currentAd?.podIndex || 1 }} of {{ currentAd?.totalAds || 1 }}</span>
          </div>
          <div v-if="currentAd?.sponsorTag" class="bg-black/70 backdrop-blur-md text-white text-xs font-semibold px-2.5 py-1 rounded-md border border-white/20">
            {{ currentAd.sponsorTag }}
          </div>
        </div>
        <div v-if="currentAd" class="absolute bottom-6 left-6 md:bottom-8 md:left-8 z-[160] max-w-[280px] md:max-w-sm pointer-events-auto cursor-pointer group" @click.stop="handleAdClick">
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
        <button v-if="adSkipCountdown === 0" @click.stop="skipAd" class="absolute bottom-8 right-6 md:bottom-12 md:right-12 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/30 text-white px-6 py-2 md:px-8 md:py-3 rounded-full font-bold transition-all flex items-center shadow-[0_0_20px_rgba(0,0,0,0.5)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] hover:scale-105">
          Skip Ad <svg class="w-4 h-4 ml-2" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"></path></svg>
        </button>
        <div v-else class="absolute bottom-8 right-6 md:bottom-12 md:right-12 bg-black/40 backdrop-blur-md border border-white/10 text-white/90 px-6 py-2 md:px-8 md:py-3 rounded-full font-medium shadow-lg select-none">
          Skip in {{ adSkipCountdown }}s
        </div>
      </div>
    </transition>

    <!-- Up Next Episode Autoplay Overlay (Cinematic Glassmorphism) -->
    <transition name="fade">
      <div v-if="showNextEpisodeOverlay && nextEpisode" class="absolute inset-0 z-[140] bg-black/85 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center pointer-events-auto">
        <!-- Circular countdown visual (only if autoplay is enabled) -->
        <div v-if="autoplayEnabled" class="relative w-24 h-24 md:w-32 md:h-32 mb-6 flex items-center justify-center">
          <svg class="absolute inset-0 w-full h-full transform -rotate-90">
            <circle cx="50%" cy="50%" r="42%" stroke="rgba(255,255,255,0.1)" stroke-width="6" fill="transparent" />
            <circle 
              cx="50%" 
              cy="50%" 
              r="42%" 
              stroke="#3b82f6" 
              stroke-width="6" 
              fill="transparent" 
              stroke-dasharray="264" 
              :stroke-dashoffset="264 - (264 * autoplayCountdown / 8)" 
              class="transition-all duration-1000 ease-linear shadow-[0_0_15px_rgba(59,130,246,0.5)]" 
            />
          </svg>
          <span class="text-3xl md:text-5xl font-black text-white font-mono drop-shadow-[0_0_10px_rgba(255,255,255,0.4)] animate-pulse">{{ autoplayCountdown }}</span>
        </div>
        <!-- Static Next Episode Visual if autoplay is disabled -->
        <div v-else class="relative w-40 h-24 md:w-56 md:h-32 mb-6 rounded-xl overflow-hidden border border-white/20 shadow-lg transition-transform duration-300">
          <SkeletonImage 
            :src="nextEpisode.image" 
            :alt="nextEpisode.title" 
            aspect="custom"
            custom-class="w-full h-full"
            img-class="w-full h-full object-cover" 
            rounded="rounded-none"
          >
            <div class="absolute inset-0 bg-black/40 flex items-center justify-center z-20">
              <div class="bg-blue-500 text-white rounded-full p-3 shadow-md hover:scale-110 transition-transform">
                <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path d="M4.516 3.848a.5.5 0 0 1 .504-.002l11 6.5a.5.5 0 0 1 0 .856l-11 6.5a.5.5 0 0 1-.76-.428V4.25a.5.5 0 0 1 .256-.402z"></path></svg>
              </div>
            </div>
          </SkeletonImage>
        </div>
        
        <div class="text-xs md:text-sm font-black text-blue-500 uppercase tracking-widest mb-2">
          {{ autoplayEnabled ? 'Next Episode Playing In' : 'Up Next' }}
        </div>
        <h2 class="text-2xl md:text-4xl font-black text-white mb-1.5 max-w-xl line-clamp-1 drop-shadow-lg">{{ nextEpisode.title }}</h2>
        <p class="text-gray-400 text-sm md:text-base font-semibold mb-8">Episode {{ nextEpisode.episodeNumber }} &bull; {{ nextEpisode.duration }}</p>
        
        <div class="flex items-center justify-center gap-4">
          <button @click="cancelAutoplay" class="px-6 py-3 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-white border border-white/10 hover:border-white/30 transition-all hover:scale-105 shadow-md">
            Cancel
          </button>
          <button @click="playNextEpisode" class="px-8 py-3 rounded-xl font-black bg-white text-black hover:bg-gray-200 transition-all hover:scale-105 shadow-[0_0_30px_rgba(255,255,255,0.4)] flex items-center">
            <svg class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20"><path d="M4.516 3.848a.5.5 0 0 1 .504-.002l11 6.5a.5.5 0 0 1 0 .856l-11 6.5a.5.5 0 0 1-.76-.428V4.25a.5.5 0 0 1 .256-.402z"></path></svg>
            Play Now
          </button>
        </div>
      </div>
    </transition>

    <!-- Season Finished / Recommendations Overlay (Premium Netflix-like Grid) -->
    <transition name="fade">
      <div v-if="showRecommendationsOverlay" class="absolute inset-0 z-[140] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center p-6 overflow-y-auto pointer-events-auto">
        <div class="text-center max-w-2xl px-4 animate-scale-up">
          <div class="inline-flex items-center justify-center w-20 h-20 rounded-full bg-blue-500/20 text-blue-400 mb-6 border border-blue-500/30 shadow-[0_0_30px_rgba(59,130,246,0.3)]">
            <svg class="w-10 h-10" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>
          </div>
          <h2 class="text-3xl md:text-5xl font-black text-white mb-3 tracking-tight">You've Completed The Season</h2>
          <p class="text-gray-400 text-sm md:text-lg mb-8 max-w-md mx-auto">Explore more award-winning originals and blockbuster series right here on NIOX Play.</p>
          
          <!-- Recommendation Cards Grid -->
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-10 text-left">
            <div 
              v-for="rec in recommendations" 
              :key="rec.id" 
              @click="router.push(rec.type === 'show' ? `/shows/details/${rec.id}` : `/movie/details/${rec.id}`)"
              class="aspect-[2/3] rounded-xl overflow-hidden cursor-pointer relative border border-white/5 bg-[#1a1c23]/40 hover:scale-105 hover:shadow-[0_15px_30px_rgba(0,0,0,0.8)] hover:z-50 transition-all duration-300 group"
            >
              <SkeletonImage 
                :src="rec.image" 
                :alt="rec.title" 
                aspect="poster"
                custom-class="w-full h-full"
                img-class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" 
                rounded="rounded-none"
              >
                <div class="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end z-20">
                  <span class="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-0.5">{{ rec.type }}</span>
                  <h3 class="text-white font-bold text-xs md:text-sm line-clamp-2 drop-shadow-md">{{ rec.title }}</h3>
                </div>
              </SkeletonImage>
            </div>
          </div>
          
          <div class="flex items-center justify-center gap-4">
            <button @click="router.push('/')" class="px-8 py-3.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-white border border-white/10 hover:border-white/30 transition-all hover:scale-105 shadow-md flex items-center">
              <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg> Home
            </button>
            <button @click="playEpisode(episodes[0])" class="px-8 py-3.5 rounded-xl font-black bg-white text-black hover:bg-gray-200 transition-all hover:scale-105 shadow-[0_0_30px_rgba(255,255,255,0.3)] flex items-center">
              Replay Season <svg class="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
            </button>
          </div>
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
              <!-- Autoplay Toggle Switch in player control bar -->
              <div v-if="nextEpisode" class="items-center gap-2 cursor-pointer select-none text-gray-300 hover:text-white transition-colors hidden lg:flex" @click="toggleAutoplaySetting" title="Toggle Autoplay Next Episode">
                <span class="text-[10px] font-bold uppercase tracking-wider text-gray-400">Autoplay</span>
                <div class="relative w-8 h-5 bg-white/10 rounded-full transition-colors duration-300" :class="autoplayEnabled ? '!bg-blue-600' : ''">
                  <div class="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform duration-300 transform shadow" :class="autoplayEnabled ? 'translate-x-3' : ''"></div>
                </div>
              </div>
              
              <button 
                v-if="nextEpisode" 
                @click="playNextEpisode" 
                class="hover:text-blue-400 hover:scale-105 transition-all drop-shadow-[0_0_10px_rgba(255,255,255,0.3)] mr-1 flex items-center gap-1.5 text-xs md:text-sm font-black uppercase tracking-wider text-gray-300 border border-white/20 px-3 py-1.5 md:px-4 md:py-2 rounded-lg bg-white/10 backdrop-blur-md"
                title="Next Episode"
              >
                <span>Next</span>
                <svg class="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7"></path></svg>
              </button>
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