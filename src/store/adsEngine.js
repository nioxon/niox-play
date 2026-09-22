import { ref, nextTick } from 'vue'
import { postNioxData } from './api'
import { useWallet } from './useWallet'

export function useAdsEngine(adType, options = {}) {
  const isAdPlaying = ref(false)
  const adSkipCountdown = ref(10)
  const adVideoRef = ref(null)
  const currentAd = ref(null)
  const { recordAdWatchReward } = useWallet()
  
  // Mid-roll intervals (seconds) based on content type (180s / 3m for premium movie/show ad rotation)
  const interval = adType === 'masala' ? 60 : 180
  const nextAdTime = ref(interval)
  let adTimer = null

  // Logging Functions with Rich Passenger & Seat Screen Telemetry
  const getPassengerTelemetry = () => {
    let storedUser = null;
    try {
      storedUser = JSON.parse(localStorage.getItem('niox_user') || 'null');
    } catch (e) {}

    return {
      user_id: storedUser?.id || storedUser?.user_id || null,
      mobile: storedUser?.phone || storedUser?.mobile || null,
      seat_number: localStorage.getItem('niox_seat_number') || localStorage.getItem('seat_number') || null,
      device_id: localStorage.getItem('niox_device_id') || 'PASSENGER_APP',
      content_id: options.contentId || options.movieId || options.seriesId || localStorage.getItem('niox_current_content_id') || null,
      content_type: adType || options.contentType || 'movie'
    };
  };

  const logImpression = async (adId, isCompleted = false, duration = 0) => {
    try {
      const telemetry = getPassengerTelemetry();
      await postNioxData('/ad_impression', {
        ad_id: String(adId),
        campaign_id: currentAd.value?.campaign_id || String(adId),
        creative_id: currentAd.value?.creative_id || String(adId),
        content_id: telemetry.content_id,
        content_type: telemetry.content_type,
        user_id: telemetry.user_id,
        mobile: telemetry.mobile,
        seat_number: telemetry.seat_number,
        device_id: telemetry.device_id,
        watch_duration: duration,
        completed: isCompleted,
        played_at: new Date().toISOString()
      });
    } catch (e) { 
      console.warn('Failed to log ad impression with telemetry', e);
    }
  };

  const handleAdClick = async () => {
    if (currentAd.value && currentAd.value.clickUrl) {
      try {
        const telemetry = getPassengerTelemetry();
        await postNioxData('/ad_click', { 
          ad_id: String(currentAd.value.id),
          campaign_id: currentAd.value?.campaign_id || String(currentAd.value.id),
          creative_id: currentAd.value?.creative_id || String(currentAd.value.id),
          content_id: telemetry.content_id,
          content_type: telemetry.content_type,
          user_id: telemetry.user_id,
          mobile: telemetry.mobile,
          seat_number: telemetry.seat_number,
          clicked_at: new Date().toISOString()
        });
      } catch (e) { 
        console.warn('Failed to log ad click', e);
      }
      
      // Open the sponsor's link in a new tab
      window.open(currentAd.value.clickUrl, '_blank');
    }
  };

  const startAd = async () => {
    // Immediately pause the main video while we fetch the ad
    if (options.onAdStart) options.onAdStart()
    
    try {
      // Fetch the next ad campaign utilizing the Niox API format
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), 2500))
      const fetchAdPromise = postNioxData('/ads', { ad_type: adType })
      
      // Enforce a hard 2.5s maximum fetch limit to prevent blocking the stream
      const response = await Promise.race([fetchAdPromise, timeoutPromise])
      const data = response?.Niox_Play_App !== undefined ? response.Niox_Play_App : (response?.data || response)
      
      const ad = Array.isArray(data) ? (data.length > 0 ? data[0] : null) : (data?.ad || data)
      
      if (!ad || (!ad.video_url && !ad.url)) throw new Error("No ad inventory available.")
      
      const skipSeconds = ad.skip_time !== undefined && ad.skip_time !== null ? Number(ad.skip_time) : 5

      currentAd.value = {
        id: String(ad.id || ad.ad_id || '1'),
        campaign_id: String(ad.campaign_id || ad.id || '1'),
        creative_id: String(ad.creative_id || ad.id || '1'),
        url: ad.video_url || ad.url,
        title: ad.title || ad.ad_title || 'Advertisement',
        description: ad.description || ad.ad_description || '',
        clickUrl: ad.click_url || ad.redirect_url || '',
        skipTime: skipSeconds
      }
      
      isAdPlaying.value = true
      adSkipCountdown.value = skipSeconds > 0 ? skipSeconds : 0
      
      nextTick(() => {
        if (adVideoRef.value) {
          adVideoRef.value.play().then(() => {
            // Log impression only when the ad successfully starts playing
            logImpression(currentAd.value.id)
          }).catch(() => {})
          
          adTimer = setInterval(() => {
            if (adSkipCountdown.value > 0) adSkipCountdown.value--
          }, 1000)
        }
      })
    } catch (error) {
      if (error.message === 'TIMEOUT') {
        console.warn("Ad server took too long to respond, skipping directly to content...")
      } else if (error.message === 'No ad inventory available.') {
        console.info("No active ads scheduled. Playing content directly.")
      } else {
        console.warn("Failed to fetch ad, skipping directly to content...", error.message)
      }
      
      // If the API fails or returns no ad, immediately resume the main video
      if (options.onAdEnd) options.onAdEnd()
    }
  }

  const finishAd = (wasWatchedFully = true) => {
    isAdPlaying.value = false
    let durationWatched = 0
    if (adVideoRef.value) {
      durationWatched = Math.round(adVideoRef.value.currentTime || 0)
      adVideoRef.value.pause()
      adVideoRef.value.currentTime = 0
    }
    clearInterval(adTimer)

    // Log completion / skip telemetry update
    if (currentAd.value) {
      logImpression(currentAd.value.id, wasWatchedFully, durationWatched)
    }

    // Credit NioxCoin profit sharing reward to passenger wallet
    try {
      const rewardCoins = wasWatchedFully ? 10 : 5
      recordAdWatchReward(rewardCoins, currentAd.value?.title || 'Sponsored Cinema Ad')
    } catch (e) {
      console.warn('Could not credit ad profit sharing reward:', e)
    }

    if (options.onAdEnd) options.onAdEnd()
  }

  const skipAd = () => {
    finishAd(false)
  }

  const checkMidRoll = (currentTime) => {
    if (currentTime >= nextAdTime.value && !isAdPlaying.value) {
      startAd()
    }
  }

  const resetAdTimer = (currentTime = 0) => {
    nextAdTime.value = currentTime + interval
  }

  const handleAdKeydown = (e) => {
    if (!isAdPlaying.value) return false
    if (e.key === ' ' || e.key.toLowerCase() === 'k') {
      e.preventDefault()
      if (adVideoRef.value) {
        if (adVideoRef.value.paused) adVideoRef.value.play()
        else adVideoRef.value.pause()
      }
    }
    return true // Event was handled
  }

  const cleanupAds = () => {
    clearInterval(adTimer)
  }

  return { isAdPlaying, adSkipCountdown, adVideoRef, currentAd, startAd, skipAd, checkMidRoll, resetAdTimer, handleAdKeydown, cleanupAds, handleAdClick }
}
