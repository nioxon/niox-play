import { ref, nextTick } from 'vue'
import axios from 'axios'
import Hls from 'hls.js'
import { postNioxData, connectionState, getNetworkContext, isLocalBusConnected, resolveMediaUrl } from './api'
import { useWallet } from './useWallet'

export function useAdsEngine(adType, options = {}) {
  const isAdPlaying = ref(false)
  const adSkipCountdown = ref(10)
  const adVideoRef = ref(null)
  const currentAd = ref(null)
  const isAdMuted = ref(false)
  let adHlsInstance = null
  const isImageAsset = (url) => /\.(jpg|jpeg|png|webp|gif|avif)($|\?)/i.test(String(url || ''))
  const isHlsAsset = (url) => /\.m3u8($|\?)/i.test(String(url || ''))
  
  // YouTube-Style Multi-Ad Pod Queue (e.g. Ad 1 of 2, Ad 2 of 2)
  const adPodQueue = ref([])
  const currentPodIndex = ref(0)
  const totalPodAds = ref(1)

  // Quartile telemetry tracker per ad
  const quartilesLogged = ref({
    start: false,
    first_quartile: false,
    midpoint: false,
    third_quartile: false,
    complete: false
  })

  const { recordAdWatchReward } = useWallet()
  
  // Dynamic intervals & timing (loaded dynamically from global ad settings)
  const activeInterval = ref(adType === 'masala' ? 60 : 180)
  const activeRewardCoins = ref(10)
  const cooldownBuffer = ref(120)
  const minContentLength = ref(300)
  const nextAdTime = ref(activeInterval.value)
  let adTimer = null

  // Auto unmute on any user touch/click if browser initially forced muted playback
  const handleUserGesture = () => {
    if (isAdPlaying.value && adVideoRef.value && isAdMuted.value) {
      unmuteAd();
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('click', handleUserGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', handleUserGesture, { capture: true, passive: true });
  }

  // Collect Rich Passenger, Seat Screen, & Content Telemetry
  const getPassengerTelemetry = () => {
    let storedUser = null;
    try {
      storedUser = JSON.parse(localStorage.getItem('niox_user') || 'null');
    } catch (e) {}

    const netContext = getNetworkContext();

    return {
      user_id: storedUser?.id || storedUser?.user_id || null,
      mobile: storedUser?.phone || storedUser?.mobile || localStorage.getItem('niox_passenger_phone') || null,
      seat_number: netContext.seat_number,
      device_id: localStorage.getItem('niox_device_id') || (netContext.is_local_bus ? 'BUS_PASSENGER_DEVICE' : 'WEB_BROWSER'),
      content_id: options.contentId || options.movieId || options.seriesId || localStorage.getItem('niox_current_content_id') || null,
      content_title: options.contentTitle || localStorage.getItem('niox_current_content_title') || null,
      content_type: adType || options.contentType || 'movie'
    };
  };

  /**
   * Log Telemetry event with granular passenger mobile number, pod index, & quartiles
   * Strictly marks as running on local bus server ONLY if connected to local bus Wi-Fi and pinging local IP/URL
   */
  const logTelemetry = async (event, duration = 0, isCompleted = false) => {
    try {
      const telemetry = getPassengerTelemetry();
      const ad = currentAd.value;
      if (!ad) return;

      const netContext = getNetworkContext();

      const payload = {
        session_id: ad.sessionId || ('ad_sess_' + ad.id + '_' + Date.now()),
        event: event, // impression, start, first_quartile, midpoint, third_quartile, complete, skip, click
        event_type: event,
        ad_id: String(ad.id),
        campaign_id: String(ad.campaign_id || ad.id),
        campaign_name: ad.title || '',
        title: ad.title || '',
        creative_id: String(ad.creative_id || ad.id),
        video_url: ad.url || ad.video_url || '',
        placement_type: options.placementType || 'video_player',
        delivery_channel: netContext.delivery_channel,
        network_type: netContext.network_type,
        is_local_bus: netContext.is_local_bus,
        pod_index: ad.podIndex || 1,
        total_pod_ads: ad.totalAds || 1,
        content_id: telemetry.content_id,
        content_type: telemetry.content_type,
        content_title: telemetry.content_title,
        user_id: telemetry.user_id,
        mobile: telemetry.mobile,
        user_phone: telemetry.mobile,
        seat_number: netContext.seat_number,
        bus_id: netContext.bus_id,
        bus_number: netContext.bus_number,
        device_id: telemetry.device_id,
        watch_duration: Math.round(duration),
        completed: isCompleted,
        played_at: new Date().toISOString()
      };

      // 1. Post to unified OTT ad tracking endpoint (records local counters & forwards once to Master API)
      try {
        await postNioxData('/ad_track', payload);
      } catch (err) {
        // Fallback: If OTT local endpoint failed and on live web, post directly to Master Core API
        if (!netContext.is_local_bus) {
          try {
            const masterApiBase = typeof window !== 'undefined' && (
              window.location.hostname === 'nioxplay.com' ||
              window.location.hostname.endsWith('.nioxplay.com') ||
              window.location.hostname.endsWith('.nioxon.cloud') ||
              window.location.hostname.endsWith('.nioxon.ink')
            )
              ? 'https://master-api.nioxon.cloud/api/v1'
              : (import.meta.env.VITE_NIOX_API_URL || 'https://master-api.nioxon.cloud/api/v1');

            await axios.post(`${masterApiBase}/ads/track`, payload).catch(() => {});
          } catch (e) {}
        }
      }
    } catch (e) { 
      console.warn(`Failed to log ad telemetry (${event}):`, e);
    }
  };

  const handleAdClick = async () => {
    if (currentAd.value) {
      logTelemetry('click', adVideoRef.value?.currentTime || 0, false);

      const targetUrl = String(currentAd.value.clickUrl || '').trim();
      if (/^https?:\/\//i.test(targetUrl)) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
      }
    }
  };

  /**
   * Real-Time Video Quartile Telemetry (0%, 25%, 50%, 75%, 100%)
   */
  const onAdTimeUpdate = () => {
    const video = adVideoRef.value;
    if (!video || !video.duration || !currentAd.value) return;

    const current = video.currentTime;
    const total = video.duration;
    const progress = current / total;

    if (current >= 0.5 && !quartilesLogged.value.start) {
      quartilesLogged.value.start = true;
      logTelemetry('start', current, false);
    }

    if (progress >= 0.25 && !quartilesLogged.value.first_quartile) {
      quartilesLogged.value.first_quartile = true;
      logTelemetry('first_quartile', current, false);
    }

    if (progress >= 0.50 && !quartilesLogged.value.midpoint) {
      quartilesLogged.value.midpoint = true;
      logTelemetry('midpoint', current, false);
    }

    if (progress >= 0.75 && !quartilesLogged.value.third_quartile) {
      quartilesLogged.value.third_quartile = true;
      logTelemetry('third_quartile', current, false);
    }
  };

  const isAdLoading = ref(false)
  let lastContentPosition = 0

  /**
   * Play specific ad from the pod queue
   */
  const playPodAdAtIndex = (index) => {
    if (!adPodQueue.value || index >= adPodQueue.value.length) {
      finishAllAds(true);
      return;
    }

    currentPodIndex.value = index;
    const adData = adPodQueue.value[index];
    const total = adPodQueue.value.length;

    // Reset quartiles for this new ad
    quartilesLogged.value = {
      start: false,
      first_quartile: false,
      midpoint: false,
      third_quartile: false,
      complete: false
    };

    const skipSeconds = adData.skip_time !== undefined && adData.skip_time !== null ? Number(adData.skip_time) : 5;
    const rawMediaUrl = adData.video_url || adData.url || adData.file_url || '';
    const mediaUrl = rawMediaUrl ? resolveMediaUrl(rawMediaUrl) : '';
    const adSessionToken = 'ad_sess_' + (adData.campaign_id || adData.id || '1') + '_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9);

    currentAd.value = {
      id: String(adData.id || adData.ad_id || '1'),
      campaign_id: String(adData.campaign_id || adData.id || '1'),
      creative_id: String(adData.creative_id || adData.id || '1'),
      sessionId: adSessionToken,
      url: mediaUrl,
      title: adData.title || adData.ad_title || 'Advertisement',
      description: adData.description || adData.ad_description || '',
      clickUrl: adData.click_url || adData.redirect_url || '',
      sponsorTag: adData.sponsor_tag || (adData.is_sponsorship ? 'Sponsored' : null),
      isSponsorship: Boolean(adData.is_sponsorship),
      ctaText: adData.cta_text || 'Learn More',
      skipTime: skipSeconds,
      rewardCoins: adData.reward_coins || activeRewardCoins.value || 10,
      podIndex: index + 1,
      totalAds: total
    };

    adSkipCountdown.value = skipSeconds > 0 ? skipSeconds : 0;
    clearInterval(adTimer);

    // If media URL is missing or dummy placeholder, advance immediately
    const isPlaceholder = !mediaUrl || 
      mediaUrl.trim() === '' || 
      mediaUrl.includes('placeholder') || 
      mediaUrl.includes('example.com') || 
      mediaUrl.includes('BigBuckBunny') || 
      mediaUrl.startsWith('blob:');

    if (isPlaceholder) {
      console.warn('Ad has no playable media URL or is placeholder, advancing...', mediaUrl);
      if (currentPodIndex.value < adPodQueue.value.length - 1) {
        playPodAdAtIndex(currentPodIndex.value + 1);
      } else {
        finishAllAds(false);
      }
      return;
    }

    const isImage = isImageAsset(mediaUrl);

    if (isImage) {
      logTelemetry('impression', 0, false);
      adTimer = setInterval(() => {
        if (adSkipCountdown.value > 0) {
          adSkipCountdown.value--;
        } else {
          // Auto advance image banner ad once countdown completes
          clearInterval(adTimer);
          if (currentPodIndex.value < adPodQueue.value.length - 1) {
            playPodAdAtIndex(currentPodIndex.value + 1);
          } else {
            finishAllAds(true);
          }
        }
      }, 1000);
      return;
    }

    // Video Ad Handling (supports MP4/WebM & HLS .m3u8)
    nextTick(() => {
      const vid = adVideoRef.value;
      if (!vid) return;

      if (adHlsInstance) {
        try { adHlsInstance.destroy(); } catch (e) {}
        adHlsInstance = null;
      }

      clearInterval(adTimer);
      adTimer = setInterval(() => {
        if (adSkipCountdown.value > 0) adSkipCountdown.value--;
      }, 1000);

      const attemptPlay = () => {
        vid.muted = false;
        vid.volume = 1;
        isAdMuted.value = false;

        const playPromise = vid.play();
        if (playPromise !== undefined) {
          playPromise.then(() => {
            logTelemetry('impression', 0, false);
            isAdMuted.value = Boolean(vid.muted);
          }).catch((err) => {
            if (err.name === 'NotAllowedError' || err.name === 'NotSupportedError') {
              vid.muted = true;
              isAdMuted.value = true;
              vid.play().then(() => {
                logTelemetry('impression', 0, false);
              }).catch((retryErr) => {
                console.warn('Ad muted playback also prevented:', retryErr);
              });
            } else if (err.name !== 'AbortError') {
              console.warn('Ad auto-play prevented or stream failed:', err);
            }
          });
        }
      };

      if (isHlsAsset(mediaUrl) && Hls.isSupported()) {
        vid.removeAttribute('src');
        adHlsInstance = new Hls({ enableWorker: true, lowLatencyMode: false });
        adHlsInstance.loadSource(mediaUrl);
        adHlsInstance.attachMedia(vid);
        adHlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
          attemptPlay();
        });
        adHlsInstance.on(Hls.Events.ERROR, (evt, data) => {
          if (data.fatal) {
            onAdError(data);
          }
        });
      } else {
        if (vid.src !== mediaUrl) {
          vid.src = mediaUrl;
        }
        attemptPlay();
      }
    });
  };

  /**
   * Request Ad Pod from backend and initiate playback
   */
  const startAd = async () => {
    if (isAdPlaying.value || isAdLoading.value) return;
    isAdLoading.value = true;
    
    // Pause main content video right away so it stops firing timeupdate events!
    if (options.onAdStart) options.onAdStart();
    
    try {
      const telemetry = getPassengerTelemetry();
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), 4500));
      
      const netContext = getNetworkContext();
      const fetchAdPromise = postNioxData('/ads', { 
        placement: 'video_player',
        ad_type: adType,
        content_type: adType,
        content_id: telemetry.content_id,
        user_phone: telemetry.mobile,
        mobile: telemetry.mobile,
        delivery_channel: netContext.delivery_channel,
        network_type: netContext.network_type,
        is_local_bus: netContext.is_local_bus,
        bus_id: netContext.bus_id,
      });
      
      const response = await Promise.race([fetchAdPromise, timeoutPromise]);
      const data = response?.Niox_Play_App !== undefined ? response.Niox_Play_App : (response?.data || response);
      
      let adsToPlay = [];

      // Ingest dynamic global configuration returned from server
      if (data) {
        if (data.midroll_interval_sec) activeInterval.value = Number(data.midroll_interval_sec);
        if (data.cooldown_buffer_sec) cooldownBuffer.value = Number(data.cooldown_buffer_sec);
        if (data.reward_coins) activeRewardCoins.value = Number(data.reward_coins);
        if (data.global_config?.midroll_min_content_length_sec) {
          minContentLength.value = Number(data.global_config.midroll_min_content_length_sec);
        }
      }

      if (data && Array.isArray(data.ads) && data.ads.length > 0) {
        // Multi-ad pod returned
        adsToPlay = data.ads;
      } else if (Array.isArray(data) && data.length > 0) {
        adsToPlay = data;
      } else if (data && (data.video_url || data.url || data.file_url)) {
        adsToPlay = [data];
      }

      // Filter out invalid items without media URLs or dummy placeholders
      adsToPlay = adsToPlay.filter(a => {
        if (!a) return false;
        const u = a.video_url || a.url || a.file_url || '';
        return u && !u.includes('placeholder') && !u.includes('example.com') && !u.includes('blob:');
      });

      if (adsToPlay.length === 0) {
        throw new Error("No ad inventory available.");
      }

      adPodQueue.value = adsToPlay;
      totalPodAds.value = adsToPlay.length;
      isAdPlaying.value = true;
      isAdLoading.value = false;

      // Start playing Ad 1 of Pod
      playPodAdAtIndex(0);

    } catch (error) {
      if (error.message === 'TIMEOUT') {
        console.warn("Ad server response timed out, resuming feature film seamlessly...");
      } else if (error.message === 'No ad inventory available.') {
        console.info("No active ads scheduled. Playing feature film directly.");
      } else {
        console.warn("Ad fetch skipped:", error.message);
      }
      
      isAdPlaying.value = false;
      isAdLoading.value = false;
      nextAdTime.value = lastContentPosition + Math.max(activeInterval.value, cooldownBuffer.value, 120);
      if (options.onAdEnd) options.onAdEnd();
    }
  };

  /**
   * Move to Next Ad in Pod or Finish Pod
   */
  const onAdEnded = () => {
    const duration = adVideoRef.value ? Math.round(adVideoRef.value.currentTime || 0) : 0;
    logTelemetry('complete', duration, true);

    if (currentPodIndex.value < adPodQueue.value.length - 1) {
      // Advance to next ad in YouTube pod sequence (e.g. Ad 2 of 2)
      playPodAdAtIndex(currentPodIndex.value + 1);
    } else {
      finishAllAds(true);
    }
  };

  const skipAd = () => {
    const duration = adVideoRef.value ? Math.round(adVideoRef.value.currentTime || 0) : 0;
    logTelemetry('skip', duration, false);

    if (currentPodIndex.value < adPodQueue.value.length - 1) {
      // Advance to next ad in pod if there is a second ad
      playPodAdAtIndex(currentPodIndex.value + 1);
    } else {
      finishAllAds(false);
    }
  };

  const finishAllAds = (wasWatchedFully = true) => {
    isAdPlaying.value = false;
    isAdLoading.value = false;
    clearInterval(adTimer);

    if (adHlsInstance) {
      try { adHlsInstance.destroy(); } catch (e) {}
      adHlsInstance = null;
    }

    if (adVideoRef.value) {
      try {
        adVideoRef.value.pause();
        adVideoRef.value.removeAttribute('src');
      } catch (e) {}
    }

    // Credit NioxCoin profit sharing reward to NX-Wallet only if ad actually played (not errored before playing)
    if (wasWatchedFully) {
      try {
        const rewardCoins = currentAd.value?.rewardCoins || activeRewardCoins.value || 10;
        recordAdWatchReward(rewardCoins, currentAd.value?.title || 'Sponsored Cinema Ad');
      } catch (e) {
        console.warn('Could not credit ad reward:', e);
      }
    }

    // Advance nextAdTime relative to movie playhead position to guarantee no immediate re-triggering
    nextAdTime.value = Math.max(nextAdTime.value, lastContentPosition + Math.max(activeInterval.value, cooldownBuffer.value, 120));

    if (options.onAdEnd) options.onAdEnd();
  };

  const checkMidRoll = (currentTime, duration = 0) => {
    if (currentTime !== undefined && currentTime !== null) {
      lastContentPosition = Number(currentTime);
    }

    if (isAdPlaying.value || isAdLoading.value) {
      return;
    }

    if (minContentLength.value > 0 && duration > 0 && duration < minContentLength.value) {
      return;
    }

    if (currentTime >= nextAdTime.value) {
      // Immediately push nextAdTime ahead to block redundant frame triggers
      nextAdTime.value = currentTime + Math.max(activeInterval.value, cooldownBuffer.value, 120);
      startAd();
    }
  };

  const resetAdTimer = (currentTime = 0) => {
    lastContentPosition = Number(currentTime) || 0;
    nextAdTime.value = lastContentPosition + Math.max(activeInterval.value, 120);
  };

  const handleAdKeydown = (e) => {
    if (!isAdPlaying.value) return false;
    if (e.key === ' ' || e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (adVideoRef.value) {
        if (adVideoRef.value.paused) adVideoRef.value.play();
        else adVideoRef.value.pause();
      }
    }
    return true;
  };

  const onAdError = (err) => {
    if (!isAdPlaying.value) return;
    const vid = adVideoRef.value;
    // Suppress error if video element is already detached or has empty/cleared src
    if (!vid || !vid.currentSrc || vid.currentSrc === window.location.href) {
      return;
    }

    console.warn('Ad media playback error or missing file, seamlessly skipping ad:', err, vid.error ? { code: vid.error.code, message: vid.error.message } : null, vid.currentSrc);
    clearInterval(adTimer);

    // Bump nextAdTime to prevent continuous immediate error loops
    nextAdTime.value = Math.max(nextAdTime.value, lastContentPosition + Math.max(activeInterval.value, cooldownBuffer.value, 120));

    if (adPodQueue.value && currentPodIndex.value < adPodQueue.value.length - 1) {
      playPodAdAtIndex(currentPodIndex.value + 1);
    } else {
      finishAllAds(false);
    }
  };

  const unmuteAd = () => {
    if (!adVideoRef.value) return;
    adVideoRef.value.muted = false;
    adVideoRef.value.volume = 1;
    isAdMuted.value = false;
  };

  const toggleAdMute = () => {
    if (!adVideoRef.value) return;
    adVideoRef.value.muted = !adVideoRef.value.muted;
    isAdMuted.value = adVideoRef.value.muted;
    if (!adVideoRef.value.muted) {
      adVideoRef.value.volume = 1;
    }
  };

  const handleAdVideoClick = () => {
    // If ad was forced muted by browser autoplay policy, first tap seamlessly unblocks sound!
    if (isAdMuted.value) {
      unmuteAd();
      return;
    }
    handleAdClick();
  };

  const cleanupAds = () => {
    clearInterval(adTimer);
    if (adHlsInstance) {
      try { adHlsInstance.destroy(); } catch (e) {}
      adHlsInstance = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('click', handleUserGesture, { capture: true });
      window.removeEventListener('touchstart', handleUserGesture, { capture: true });
    }
    isAdPlaying.value = false;
    isAdLoading.value = false;
  };

  return { 
    isAdPlaying, 
    isAdLoading,
    adSkipCountdown, 
    adVideoRef, 
    currentAd, 
    isAdMuted,
    unmuteAd,
    toggleAdMute,
    handleAdVideoClick,
    currentPodIndex, 
    totalPodAds,
    activeInterval,
    activeRewardCoins,
    cooldownBuffer,
    minContentLength,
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
  };
}
