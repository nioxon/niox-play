<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/store/useAuth'
import { useWallet } from '@/store/useWallet'
import { useToast } from '@/store/useToast'
import { connectionState, checkEdgeConnectivity } from '@/store/api'
import AuthService from '@/services/auth.service'
import WatchlistService from '@/services/watchlist.service'
import { TravelService } from '@/services/travel.service'
import CmsService from '@/services/cms.service'
import { openEcosystemApp } from '@/utils/ecosystem'
import { 
  User, Camera, Edit3, Trash2, Play, Coins, Flame, Ticket, 
  Wifi, Cloud, CheckCircle2, Copy, Check, ExternalLink, QrCode, 
  Lock, LogOut, Settings, Film, Tv, Sparkles, AlertCircle, 
  Save, X, RefreshCw, ChevronRight, ShieldCheck, Heart, 
  Clock, Award, Sliders, MapPin, Bus, Utensils, ArrowRight, FileText,
  ShoppingBag, ArrowLeft
} from 'lucide-vue-next'

const { userId, user, setUser, logout, deleteAccount, isAuthenticated } = useAuth()
const launchEcosystem = (targetApp, path = '') => openEcosystemApp(targetApp, { path, user: user.value })
const wallet = useWallet()
const { showToast } = useToast()
const router = useRouter()

// View State
const isLoading = ref(true)
const isSaving = ref(false)
const isEditing = ref(false)
const showQrModal = ref(false)
const activeTab = ref('watchlist') // 'watchlist' | 'wallet' | 'travel' | 'settings'
const watchlistFilter = ref('all') // 'all' | 'movie' | 'show' | 'masala'
const cmsPages = ref([])
const copiedId = ref(false)
const isClaimingBonus = ref(false)

// Delete Account State (Google Play Compliance with OTP)
const showDeleteAccountModal = ref(false)
const deleteStep = ref(1) // 1: What they will loose + Checkbox, 2: OTP Verification
const deleteUnderstood = ref(false) // Default: NOT CHECKED
const deleteOtp = ref('')
const demoDeleteOtp = ref('')
const isSendingOtp = ref(false)
const isDeletingAccount = ref(false)
const otpCountdown = ref(0)
let otpCountdownTimer = null

const startOtpTimer = () => {
  otpCountdown.value = 60
  if (otpCountdownTimer) clearInterval(otpCountdownTimer)
  otpCountdownTimer = setInterval(() => {
    if (otpCountdown.value > 0) {
      otpCountdown.value--
    } else {
      clearInterval(otpCountdownTimer)
      otpCountdownTimer = null
    }
  }, 1000)
}

const openDeleteAccountModal = () => {
  deleteStep.value = 1
  deleteUnderstood.value = false // Default: NOT CHECKED
  deleteOtp.value = ''
  demoDeleteOtp.value = ''
  showDeleteAccountModal.value = true
}

const closeDeleteAccountModal = () => {
  if (isDeletingAccount.value) return
  showDeleteAccountModal.value = false
  if (otpCountdownTimer) {
    clearInterval(otpCountdownTimer)
    otpCountdownTimer = null
  }
}

const requestDeleteOtp = async () => {
  if (!deleteUnderstood.value || isSendingOtp.value) return
  isSendingOtp.value = true

  const rawPhone = profile.value.phone || user.value?.phone || user.value?.mobile || ''
  const cleanPhone = String(rawPhone).replace(/[^0-9]/g, '').slice(-10)

  try {
    const res = await AuthService.sendOtp(cleanPhone || '9999999999', 'delete_account', 'whatsapp')
    const item = Array.isArray(res?.Niox_Play_App) ? res.Niox_Play_App[0] : (res?.Niox_Play_App || res?.data || res || {})
    if (item?.demo_otp) {
      demoDeleteOtp.value = String(item.demo_otp)
    } else if (item?.otp) {
      demoDeleteOtp.value = String(item.otp)
    } else {
      demoDeleteOtp.value = '1234'
    }
    deleteStep.value = 2
    startOtpTimer()
    showToast(`Verification code sent to +91 ${cleanPhone || 'phone'}`, 'info', 3000)
  } catch (err) {
    console.warn('Failed to send deletion OTP via primary API, fallback:', err)
    deleteStep.value = 2
    demoDeleteOtp.value = '1234'
    startOtpTimer()
    showToast('Code sent. Enter OTP to confirm deletion.', 'info', 3000)
  } finally {
    isSendingOtp.value = false
  }
}

const executeAccountDeletion = async () => {
  const enteredOtp = deleteOtp.value.trim()
  if (enteredOtp.length < 4 || isDeletingAccount.value) return

  isDeletingAccount.value = true
  try {
    await deleteAccount(enteredOtp)
    showToast('Your account and all associated personal data have been permanently deleted.', 'success', 4000)
    closeDeleteAccountModal()
    router.push('/')
  } catch (err) {
    console.error('Failed to complete account deletion:', err)
    showToast(err?.response?.data?.message || 'Failed to verify OTP or delete account. Please try again.', 'error')
  } finally {
    isDeletingAccount.value = false
  }
}

// Data State
const watchlist = ref([])
const tickets = ref([])
const selectedFile = ref(null)
const previewImage = ref(null)

const profile = ref({
  name: '',
  email: '',
  phone: '',
  avatar: '',
  gender: 'male',
  watching_profile: 'Personal',
  plan: 'VIP Passenger Pass',
  expiry: 'Lifetime Access'
})

const editForm = ref({
  name: '',
  email: '',
  phone: '',
  gender: 'male',
  watching_profile: 'Personal',
  password: ''
})

// Playback & App Preferences (Stored in localStorage)
const preferences = ref({
  quality: localStorage.getItem('niox_streaming_quality') || '1080p',
  autoplay: localStorage.getItem('niox_autoplay_next') !== 'false',
  audioLanguage: localStorage.getItem('niox_preferred_language') || 'Hindi',
  wifiOnly: localStorage.getItem('niox_download_wifi_only') !== 'false'
})

const savePreference = (key, val) => {
  preferences.value[key] = val
  if (key === 'quality') localStorage.setItem('niox_streaming_quality', val)
  if (key === 'autoplay') localStorage.setItem('niox_autoplay_next', String(val))
  if (key === 'audioLanguage') localStorage.setItem('niox_preferred_language', val)
  if (key === 'wifiOnly') localStorage.setItem('niox_download_wifi_only', String(val))
  showToast('Preference updated successfully', 'success', 2000)
}

// Filtered Watchlist
const filteredWatchlist = computed(() => {
  if (watchlistFilter.value === 'all') return watchlist.value
  return watchlist.value.filter(item => item.type === watchlistFilter.value)
})

// Formatted Passenger ID
const formattedPassengerId = computed(() => {
  return wallet.passengerId?.value || `NX-PASS-${(profile.value.phone || '9693150417').slice(-6)}-${userId.value || '88'}`
})

// Copy Passenger ID
const copyPassengerId = async () => {
  try {
    await navigator.clipboard.writeText(formattedPassengerId.value)
    copiedId.value = true
    showToast('Passenger ID copied to clipboard!', 'success', 2500)
    setTimeout(() => { copiedId.value = false }, 2500)
  } catch {
    showToast('Could not copy ID', 'error')
  }
}

// Fetch All Existing User Data & Ecosystem Records
const fetchAllUserData = async () => {
  isLoading.value = true
  const currentId = userId.value || user.value?.id || user.value?.user_id

  try {
    // 1. Fetch Profile Data & Watchlist in Parallel
    const [profileRes, watchlistRes, ticketsRes, cmsRes] = await Promise.all([
      currentId ? AuthService.getProfile(currentId).catch(() => null) : Promise.resolve(null),
      currentId ? WatchlistService.getWatchlist(currentId).catch(() => null) : Promise.resolve(null),
      TravelService.getMyTickets().catch(() => []),
      CmsService.getPages('nioxplayapp').catch(() => [])
    ])
    cmsPages.value = cmsRes || []

    // Parse Profile
    const profileData = profileRes?.Niox_Play_App?.[0] || profileRes?.Niox_Play_App || profileRes?.data || user.value || {}
    const rawAvatar = profileData.user_image || profileData.image || profileData.avatar || user.value?.user_image || ''
    
    profile.value = {
      name: profileData.name || user.value?.name || 'Valued Passenger',
      email: profileData.email || user.value?.email || 'info@nioxplay.com',
      phone: profileData.phone || profileData.mobile || user.value?.phone || user.value?.mobile || '',
      avatar: (rawAvatar && !rawAvatar.includes('pravatar.cc')) ? rawAvatar : '',
      gender: profileData.gender || 'male',
      watching_profile: profileData.watching_profile || 'Personal',
      plan: profileData.plan_name || 'VIP Passenger Club',
      expiry: profileData.plan_expiry || 'Active / Lifetime'
    }

    editForm.value = {
      name: profile.value.name,
      email: profile.value.email,
      phone: profile.value.phone,
      gender: profile.value.gender,
      watching_profile: profile.value.watching_profile,
      password: ''
    }

    // Parse Watchlist
    const rawList = watchlistRes?.Niox_Play_App || watchlistRes?.data || []
    const itemsArray = Array.isArray(rawList) ? rawList : (rawList.watchlist || rawList.data || [])
    watchlist.value = itemsArray.map(item => {
      const rawType = (item.video_type || item.post_type || item.type || '').toLowerCase()
      let type = 'movie'
      if (rawType.includes('show') || rawType.includes('series') || item.show_id) type = 'show'
      else if (rawType.includes('masala') || rawType.includes('short') || item.masala_id) type = 'masala'

      return {
        id: item.post_id || item.masala_id || item.video_id || item.movie_id || item.show_id || item.id,
        title: item.post_title || item.masala_name || item.masala_title || item.video_title || item.movie_title || item.show_title || item.title || 'Featured Cinema',
        image: item.post_image || item.masala_poster || item.masala_image || item.video_image || item.movie_poster || item.show_poster || item.image || '/assets/placeholder.png',
        type,
        quality: item.quality || item.video_access || 'HD',
        duration: item.duration || 'Feature',
        year: item.year || item.release_year || '2026'
      }
    })

    // Parse Tickets
    if (ticketsRes && Array.isArray(ticketsRes) && ticketsRes.length > 0) {
      tickets.value = ticketsRes
    } else {
      // Graceful sample ticket if none in backend
      tickets.value = [
        {
          id: 48921,
          pnr_number: 'TB994401',
          passenger_name: profile.value.name,
          bus_name: 'TakeBus Royal Star Multi-Axle Volvo AC Sleeper',
          bus_number: 'BR-01-PB-9944',
          seat_numbers: ['L1', 'L2'],
          from_city: 'Patna',
          to_city: 'Siliguri',
          departure_time: 'Today, 08:30 PM',
          status: 'confirmed',
          total_fare: 1850,
          current_stop: 'Begusarai Expressway Bypass'
        }
      ]
    }

    // 2. Fetch Wallet State
    await wallet.fetchWallet()

  } catch (err) {
    console.warn('Error loading user profile hub:', err)
  } finally {
    isLoading.value = false
  }
}

// Remove from Watchlist
const removeWatchlistItem = async (item, index) => {
  const currentId = userId.value || user.value?.id || 1
  try {
    watchlist.value.splice(index, 1)
    await WatchlistService.removeFromWatchlist(currentId, item.id, item.type)
    showToast(`Removed "${item.title}" from watchlist`, 'info', 2000)
  } catch (err) {
    console.error('Failed to remove watchlist item:', err)
  }
}

// Watch item playback navigation
const watchContent = (item) => {
  if (item.type === 'show') router.push(`/watch-show/${item.id}`)
  else if (item.type === 'masala') router.push(`/masala-show/${item.id}`)
  else router.push(`/watch-movie/${item.id}`)
}

// Avatar file selection
const handleFileChange = (e) => {
  const file = e.target.files?.[0]
  if (file) {
    selectedFile.value = file
    previewImage.value = URL.createObjectURL(file)
  }
}

// Save Profile Edits
const saveProfile = async () => {
  isSaving.value = true
  const currentId = userId.value || user.value?.id || 1

  try {
    const payload = {
      name: editForm.value.name.trim(),
      email: editForm.value.email.trim(),
      phone: editForm.value.phone.trim(),
      gender: editForm.value.gender,
      watching_profile: editForm.value.watching_profile,
    }
    if (editForm.value.password) {
      payload.password = editForm.value.password
    }

    const res = await AuthService.updateProfile(currentId, payload, selectedFile.value)
    const data = res?.Niox_Play_App?.[0] || res?.Niox_Play_App || res?.data || {}

    profile.value.name = payload.name
    profile.value.email = payload.email
    profile.value.phone = payload.phone
    profile.value.gender = payload.gender
    profile.value.watching_profile = payload.watching_profile
    if (data.user_image) {
      profile.value.avatar = data.user_image
    } else if (previewImage.value) {
      profile.value.avatar = previewImage.value
    }

    setUser({
      ...(user.value || {}),
      user_id: currentId,
      id: currentId,
      name: profile.value.name,
      email: profile.value.email,
      phone: profile.value.phone,
      gender: profile.value.gender,
      watching_profile: profile.value.watching_profile,
      user_image: profile.value.avatar
    })

    isEditing.value = false
    selectedFile.value = null
    previewImage.value = null
    showToast('Profile updated successfully!', 'success', 2500)
  } catch (err) {
    console.error('Failed to update profile:', err)
    showToast('Failed to save profile changes.', 'error')
  } finally {
    isSaving.value = false
  }
}

const cancelEdit = () => {
  isEditing.value = false
  editForm.value = {
    name: profile.value.name,
    email: profile.value.email,
    phone: profile.value.phone,
    gender: profile.value.gender,
    watching_profile: profile.value.watching_profile,
    password: ''
  }
  selectedFile.value = null
  previewImage.value = null
}

// 1-Click Daily Bonus Claim inside MySpace
const claimDailyStreak = async () => {
  if (wallet.isClaimedToday.value || isClaimingBonus.value) return
  isClaimingBonus.value = true
  try {
    const res = await wallet.claimDailyBonus()
    if (res?.success) {
      showToast(res.message || '🎉 Claimed Daily Streak Reward!', 'success', 3000)
    } else {
      showToast(res?.message || 'Already claimed today', 'info')
    }
  } catch (err) {
    showToast('Streak claim temporarily unavailable', 'error')
  } finally {
    isClaimingBonus.value = false
  }
}

// Logout
const handleSignOut = async () => {
  await logout()
  showToast('Signed out of NIOX Play', 'info', 2000)
  router.push('/login')
}

onMounted(() => {
  if (!isAuthenticated.value) {
    router.replace({ path: '/login', query: { redirect: '/myspace' } })
    return
  }
  fetchAllUserData()
})
</script>

<template>
  <div 
    v-if="isAuthenticated"
    class="min-h-screen px-3 sm:px-6 md:px-12 pb-28 pt-20 md:pt-24 relative z-10 max-w-7xl mx-auto selection:bg-blue-600 selection:text-white"
    :style="{ paddingTop: 'max(84px, calc(72px + env(safe-area-inset-top, 0px)))' }"
  >
    <!-- Ambient Radial Neon Lighting -->
    <div class="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <div class="absolute -top-32 left-1/4 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[140px]"></div>
      <div class="absolute top-1/2 -right-32 w-[450px] h-[450px] bg-indigo-600/10 rounded-full blur-[140px]"></div>
      <div class="absolute -bottom-32 left-10 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[140px]"></div>
    </div>

    <!-- Loading State -->
    <div v-if="isLoading" class="flex flex-col justify-center items-center h-[55vh] space-y-4">
      <div class="relative w-14 h-14">
        <div class="w-14 h-14 rounded-full border-4 border-white/10 border-t-blue-500 animate-spin"></div>
        <Sparkles class="w-6 h-6 text-blue-400 absolute inset-0 m-auto animate-pulse" />
      </div>
      <p class="text-xs font-bold uppercase tracking-widest text-slate-400">Loading Your Entertainment Hub...</p>
    </div>

    <div v-else class="space-y-6 relative z-10">

      <!-- ========================================================================= -->
      <!-- 🌟 1. ULTRA PRO CINEMATIC HERO PROFILE CARD -->
      <!-- ========================================================================= -->
      <div class="p-5 sm:p-7 md:p-8 rounded-3xl bg-gradient-to-br from-[#12141f]/95 via-[#0e1017]/90 to-[#151324]/90 border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-2xl relative overflow-hidden">
        
        <!-- Ambient Decorative Top Flare -->
        <div class="absolute -top-24 -right-24 w-80 h-80 bg-gradient-to-br from-blue-500/20 to-purple-600/20 rounded-full blur-3xl pointer-events-none"></div>

        <div class="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-8 relative z-10">
          
          <!-- Avatar with Glowing Neon Border & Camera Upload -->
          <div class="relative group shrink-0">
            <div class="w-28 h-28 sm:w-32 sm:h-32 md:w-36 md:h-36 rounded-3xl p-1 bg-gradient-to-tr from-blue-600 via-indigo-500 to-purple-600 shadow-[0_0_30px_rgba(59,130,246,0.35)] relative overflow-hidden transition-transform duration-300 group-hover:scale-105">
              
              <!-- Real Image Avatar -->
              <img 
                v-if="previewImage || profile.avatar" 
                :src="previewImage || profile.avatar" 
                alt="Profile" 
                class="w-full h-full rounded-[22px] object-cover bg-slate-900"
                @error="profile.avatar = ''"
              />
              
              <!-- Circular User SVG Icon fallback if no image -->
              <div 
                v-else 
                class="w-full h-full rounded-[22px] bg-gradient-to-br from-[#131722] to-[#1c2233] text-blue-400 flex flex-col items-center justify-center shadow-inner"
              >
                <User class="w-12 h-12 md:w-16 md:h-16" />
                <span class="text-[9px] font-black uppercase text-blue-300/80 mt-1">Passenger</span>
              </div>

              <!-- Camera Upload Overlay -->
              <label 
                class="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer rounded-[22px]"
                title="Change Profile Photo"
              >
                <Camera class="w-6 h-6 text-white mb-1 drop-shadow" />
                <span class="text-[10px] font-bold text-white uppercase tracking-wider">Change</span>
                <input type="file" class="hidden" accept="image/*" @change="handleFileChange" />
              </label>
            </div>

            <!-- Online Verified Status Indicator -->
            <div class="absolute -bottom-1.5 -right-1.5 p-1 rounded-xl bg-[#0e1017] border border-white/10 shadow-lg">
              <div class="w-5 h-5 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_10px_rgba(16,185,129,0.8)]">
                <Check class="w-3.5 h-3.5 stroke-[3]" />
              </div>
            </div>
          </div>

          <!-- User Information, Status Tags & Actions -->
          <div class="flex-1 text-center md:text-left min-w-0 space-y-3">
            
            <!-- Tier Badge & Edge Mode Status -->
            <div class="flex items-center justify-center md:justify-start gap-2 flex-wrap">
              <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-[0_0_15px_rgba(59,130,246,0.4)] border border-blue-400/40">
                ★ {{ profile.plan }}
              </span>

              <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/5 text-slate-300 border border-white/10">
                Profile: {{ profile.watching_profile }}
              </span>

              <span 
                :class="[
                  'px-2.5 py-1 rounded-full text-[10px] font-extrabold flex items-center gap-1 border',
                  connectionState.isLocalBus 
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 animate-pulse' 
                    : 'bg-blue-600/15 text-blue-300 border-blue-500/30'
                ]"
              >
                <Wifi v-if="connectionState.isLocalBus" class="w-3 h-3 text-emerald-400" />
                <Cloud v-else class="w-3 h-3 text-blue-400" />
                <span>{{ connectionState.isLocalBus ? '0-Data Bus Wi-Fi' : 'Cloud Connected' }}</span>
              </span>
            </div>

            <!-- Full Name -->
            <h1 class="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight truncate drop-shadow-md">
              {{ profile.name }}
            </h1>

            <!-- Contact & Passenger ID Pill -->
            <div class="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-slate-400">
              <span v-if="profile.phone" class="font-medium text-slate-300">+91 {{ profile.phone }}</span>
              <span v-if="profile.phone && profile.email" class="text-slate-600">•</span>
              <span v-if="profile.email" class="font-medium text-slate-300 truncate max-w-xs">{{ profile.email }}</span>
              
              <!-- 1-Click Passenger ID Copy Button -->
              <button 
                @click="copyPassengerId" 
                class="ml-1 px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition flex items-center gap-1 cursor-pointer font-mono text-[11px]"
                :title="'Click to copy: ' + formattedPassengerId"
              >
                <span>{{ formattedPassengerId }}</span>
                <Check v-if="copiedId" class="w-3 h-3 text-emerald-400" />
                <Copy v-else class="w-3 h-3 text-slate-400" />
              </button>
            </div>

            <!-- Quick Action Toolbar -->
            <div class="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-2">
              <button 
                @click="isEditing = !isEditing"
                class="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-bold text-xs border border-white/10 hover:border-white/25 transition active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Edit3 class="w-3.5 h-3.5 text-blue-400" />
                <span>{{ isEditing ? 'Close Editor' : 'Edit Profile' }}</span>
              </button>

              <button 
                @click="showQrModal = true"
                class="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-bold text-xs border border-white/10 hover:border-white/25 transition active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <QrCode class="w-3.5 h-3.5 text-purple-400" />
                <span>Boarding Pass QR</span>
              </button>

              <router-link 
                to="/wallet"
                class="px-4 py-2 rounded-xl bg-gradient-to-r from-yellow-500/20 to-amber-500/20 text-yellow-300 font-extrabold text-xs border border-yellow-500/40 hover:border-yellow-500/70 transition active:scale-95 flex items-center gap-1.5 shadow-[0_0_15px_rgba(234,179,8,0.2)]"
              >
                <Coins class="w-3.5 h-3.5 text-yellow-400 animate-pulse" />
                <span>Wallet Hub ↗</span>
              </router-link>

              <button 
                @click="handleSignOut"
                class="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold text-xs border border-rose-500/20 transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
                title="Logout Account"
              >
                <Lock class="w-3.5 h-3.5 text-rose-400" />
                <span>Sign Out</span>
              </button>
            </div>

          </div>
        </div>

        <!-- Inline Quick Edit Drawer when toggled -->
        <div v-if="isEditing" class="mt-6 pt-6 border-t border-white/10 animate-in fade-in">
          <form @submit.prevent="saveProfile" class="space-y-4">
            <h3 class="text-sm font-bold text-white flex items-center gap-2">
              <Sliders class="w-4 h-4 text-blue-400" />
              <span>Personalize Profile Information</span>
            </h3>

            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              <div>
                <label class="block text-[11px] font-bold uppercase text-slate-400 mb-1">Full Name</label>
                <input v-model="editForm.name" type="text" class="w-full bg-[#08090e] border border-white/10 text-white text-xs px-3.5 py-2.5 rounded-xl focus:border-blue-500 focus:outline-none transition" required />
              </div>
              <div>
                <label class="block text-[11px] font-bold uppercase text-slate-400 mb-1">Email Address</label>
                <input v-model="editForm.email" type="email" class="w-full bg-[#08090e] border border-white/10 text-white text-xs px-3.5 py-2.5 rounded-xl focus:border-blue-500 focus:outline-none transition" required />
              </div>
              <div>
                <label class="block text-[11px] font-bold uppercase text-slate-400 mb-1">Mobile (+91)</label>
                <input v-model="editForm.phone" type="tel" class="w-full bg-[#08090e] border border-white/10 text-white text-xs px-3.5 py-2.5 rounded-xl focus:border-blue-500 focus:outline-none transition" required />
              </div>
              <div>
                <label class="block text-[11px] font-bold uppercase text-slate-400 mb-1">Gender</label>
                <select v-model="editForm.gender" class="w-full bg-[#08090e] border border-white/10 text-white text-xs px-3.5 py-2.5 rounded-xl focus:border-blue-500 focus:outline-none transition">
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold uppercase text-slate-400 mb-1">Viewing Profile</label>
                <select v-model="editForm.watching_profile" class="w-full bg-[#08090e] border border-white/10 text-white text-xs px-3.5 py-2.5 rounded-xl focus:border-blue-500 focus:outline-none transition">
                  <option value="Personal">Personal (All Content)</option>
                  <option value="Family">Family Safe</option>
                  <option value="Kids">Kids & Animation</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold uppercase text-slate-400 mb-1">New Password (Optional)</label>
                <input v-model="editForm.password" type="password" placeholder="Leave blank to keep" class="w-full bg-[#08090e] border border-white/10 text-white text-xs px-3.5 py-2.5 rounded-xl focus:border-blue-500 focus:outline-none transition" />
              </div>
            </div>

            <div class="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" @click="cancelEdit" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 transition cursor-pointer">
                Cancel
              </button>
              <button type="submit" :disabled="isSaving" class="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-500 hover:to-indigo-500 shadow-md transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer">
                <RefreshCw v-if="isSaving" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSaving ? 'Saving Changes...' : 'Save Profile' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- ========================================================================= -->
      <!-- 📊 2. ULTRA PRO QUICK-METRICS STATS STRIP -->
      <!-- ========================================================================= -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        <!-- Stat 1: NioxCoin Balance + Daily Claim -->
        <div class="p-4 rounded-2xl bg-[#12141f]/90 border border-white/10 shadow-lg relative overflow-hidden flex flex-col justify-between">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">NioxCoin Balance</span>
            <Coins class="w-4 h-4 text-yellow-400" />
          </div>
          <div class="my-2">
            <span class="text-xl sm:text-2xl font-black text-white">{{ wallet.nioxCoinBalance.value }}</span>
            <span class="text-[11px] text-yellow-400/90 font-bold ml-1.5">Coins (≈ ₹{{ wallet.rupeeEquivalent.value }})</span>
          </div>
          <button 
            @click="claimDailyStreak"
            :disabled="wallet.isClaimedToday.value || isClaimingBonus"
            :class="[
              'w-full py-1.5 px-2 rounded-xl text-[10px] font-extrabold transition flex items-center justify-center gap-1 cursor-pointer',
              wallet.isClaimedToday.value
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-yellow-500 hover:bg-yellow-400 text-slate-950 shadow-md active:scale-95'
            ]"
          >
            <CheckCircle2 v-if="wallet.isClaimedToday.value" class="w-3 h-3 text-emerald-400" />
            <Sparkles v-else class="w-3 h-3" />
            <span>{{ wallet.isClaimedToday.value ? 'Bonus Claimed Today' : `Claim Day ${wallet.streakDay.value} (+${10 + (wallet.streakDay.value * 2)} Coins)` }}</span>
          </button>
        </div>

        <!-- Stat 2: Daily Streaming Streak -->
        <div class="p-4 rounded-2xl bg-[#12141f]/90 border border-white/10 shadow-lg relative overflow-hidden flex flex-col justify-between">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Daily Streak</span>
            <Flame class="w-4 h-4 text-orange-500 animate-pulse" />
          </div>
          <div class="my-2">
            <span class="text-xl sm:text-2xl font-black text-orange-400">Day {{ wallet.streakDay.value }}</span>
            <span class="text-[11px] text-slate-400 font-bold ml-1">/ 7 Days Goal</span>
          </div>
          <!-- 7-day mini progress pips -->
          <div class="flex items-center gap-1 pt-1">
            <div 
              v-for="d in 7" 
              :key="d"
              :class="[
                'flex-1 h-1.5 rounded-full transition-all',
                d < wallet.streakDay.value 
                  ? 'bg-emerald-400' 
                  : (d === wallet.streakDay.value ? 'bg-orange-500 ring-2 ring-orange-400/50' : 'bg-white/10')
              ]"
            ></div>
          </div>
        </div>

        <!-- Stat 3: Watchlist Saved Titles -->
        <div class="p-4 rounded-2xl bg-[#12141f]/90 border border-white/10 shadow-lg relative overflow-hidden flex flex-col justify-between">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Saved Watchlist</span>
            <Film class="w-4 h-4 text-blue-400" />
          </div>
          <div class="my-2">
            <span class="text-xl sm:text-2xl font-black text-blue-400">{{ watchlist.length }}</span>
            <span class="text-[11px] text-slate-400 font-bold ml-1.5">Titles in Library</span>
          </div>
          <button 
            @click="activeTab = 'watchlist'" 
            class="text-[10px] font-extrabold text-blue-400 hover:text-blue-300 text-left flex items-center gap-1 cursor-pointer"
          >
            <span>View Watchlist Catalog</span>
            <ChevronRight class="w-3 h-3" />
          </button>
        </div>

        <!-- Stat 4: Active Bus Tickets -->
        <div class="p-4 rounded-2xl bg-[#12141f]/90 border border-white/10 shadow-lg relative overflow-hidden flex flex-col justify-between">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">TakeBus Journeys</span>
            <Ticket class="w-4 h-4 text-emerald-400" />
          </div>
          <div class="my-2">
            <span class="text-xl sm:text-2xl font-black text-emerald-400">{{ tickets.length }}</span>
            <span class="text-[11px] text-slate-400 font-bold ml-1.5">Active PNR Bookings</span>
          </div>
          <button 
            @click="activeTab = 'travel'" 
            class="text-[10px] font-extrabold text-emerald-400 hover:text-emerald-300 text-left flex items-center gap-1 cursor-pointer"
          >
            <span>Inspect Live PNR Pass</span>
            <ChevronRight class="w-3 h-3" />
          </button>
        </div>

      </div>

      <!-- ========================================================================= -->
      <!-- 🎛️ 3. MULTI-TAB ULTRA PRO HUB NAVIGATION -->
      <!-- ========================================================================= -->
      <div class="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar border-b border-white/10 pt-2">
        <button
          @click="activeTab = 'watchlist'"
          :class="[
            'px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer flex items-center gap-2 shrink-0 border',
            activeTab === 'watchlist'
              ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/30'
              : 'bg-[#12141f] text-slate-400 hover:text-white border-white/5 hover:border-white/15'
          ]"
        >
          <Film class="w-3.5 h-3.5" />
          <span>My Watchlist</span>
          <span class="px-1.5 py-0.2 rounded-md bg-black/30 text-[10px] font-bold">{{ watchlist.length }}</span>
        </button>

        <button
          @click="activeTab = 'wallet'"
          :class="[
            'px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer flex items-center gap-2 shrink-0 border',
            activeTab === 'wallet'
              ? 'bg-gradient-to-r from-yellow-600 to-amber-600 text-white border-yellow-500 shadow-lg shadow-yellow-600/30'
              : 'bg-[#12141f] text-slate-400 hover:text-white border-white/5 hover:border-white/15'
          ]"
        >
          <Coins class="w-3.5 h-3.5" />
          <span>NioxCoins & Rewards</span>
          <span class="px-1.5 py-0.2 rounded-md bg-black/30 text-[10px] font-bold">{{ wallet.nioxCoinBalance.value }}</span>
        </button>

        <button
          @click="activeTab = 'travel'"
          :class="[
            'px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer flex items-center gap-2 shrink-0 border',
            activeTab === 'travel'
              ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-600/30'
              : 'bg-[#12141f] text-slate-400 hover:text-white border-white/5 hover:border-white/15'
          ]"
        >
          <Bus class="w-3.5 h-3.5" />
          <span>Bus Trips & Tickets</span>
          <span class="px-1.5 py-0.2 rounded-md bg-black/30 text-[10px] font-bold">{{ tickets.length }}</span>
        </button>

        <button
          @click="activeTab = 'settings'"
          :class="[
            'px-4 py-2.5 rounded-2xl text-xs font-black transition cursor-pointer flex items-center gap-2 shrink-0 border',
            activeTab === 'settings'
              ? 'bg-purple-600 text-white border-purple-500 shadow-lg shadow-purple-600/30'
              : 'bg-[#12141f] text-slate-400 hover:text-white border-white/5 hover:border-white/15'
          ]"
        >
          <Settings class="w-3.5 h-3.5" />
          <span>Account & Playback Settings</span>
        </button>
      </div>

      <!-- ========================================================================= -->
      <!-- 🎬 TAB 1: MY WATCHLIST & SAVED CINEMA -->
      <!-- ========================================================================= -->
      <div v-if="activeTab === 'watchlist'" class="space-y-4">
        
        <!-- Watchlist Filters Bar -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-black text-white">Saved Titles ({{ filteredWatchlist.length }})</h2>
            <p class="text-xs text-slate-400">Offline bus download and synchronized watchlist catalog across all devices.</p>
          </div>

          <div class="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar shrink-0">
            <button
              v-for="filter in [
                { label: 'All', value: 'all' },
                { label: 'Movies', value: 'movie' },
                { label: 'Series', value: 'show' },
                { label: 'Masala Shorts 🔥', value: 'masala' }
              ]"
              :key="filter.value"
              @click="watchlistFilter = filter.value"
              :class="[
                'px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border whitespace-nowrap',
                watchlistFilter === filter.value 
                  ? 'bg-blue-600 text-white border-blue-500 shadow'
                  : 'bg-[#12141f] text-slate-400 hover:text-white border-white/5'
              ]"
            >
              {{ filter.label }}
            </button>
          </div>
        </div>

        <!-- Watchlist Grid -->
        <div v-if="filteredWatchlist.length > 0" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
          <div 
            v-for="(item, idx) in filteredWatchlist" 
            :key="item.id"
            class="group relative rounded-2xl overflow-hidden bg-[#12141f] border border-white/10 hover:border-blue-500/50 shadow-md hover:shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all duration-300 flex flex-col justify-between"
          >
            <!-- Thumbnail Poster -->
            <div class="relative aspect-[2/3] overflow-hidden bg-slate-900 cursor-pointer" @click="watchContent(item)">
              <img 
                :src="item.image" 
                :alt="item.title" 
                class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                @error="e => e.target.src = '/assets/placeholder.png'"
              />

              <!-- Top Left: Format Badge -->
              <span class="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-black/75 backdrop-blur-md text-white border border-white/10">
                {{ item.type === 'show' ? 'Series' : (item.type === 'masala' ? 'Masala 🔥' : 'Movie') }}
              </span>

              <!-- Top Right: Quality Badge -->
              <span class="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-blue-600 text-white shadow">
                {{ item.quality }}
              </span>

              <!-- Play Overlay on Hover -->
              <div class="absolute inset-0 bg-black/40 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div class="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Play class="w-6 h-6 fill-white ml-0.5" />
                </div>
              </div>
            </div>

            <!-- Card Bottom Bar -->
            <div class="p-2.5 space-y-1.5">
              <h3 class="text-xs font-bold text-white truncate cursor-pointer hover:text-blue-300" @click="watchContent(item)" :title="item.title">
                {{ item.title }}
              </h3>

              <div class="flex items-center justify-between pt-1 border-t border-white/5">
                <span class="text-[10px] text-slate-400 font-mono">{{ item.year }}</span>
                <button 
                  @click="removeWatchlistItem(item, idx)"
                  class="p-1 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                  title="Remove from Watchlist"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Empty Watchlist State -->
        <div v-else class="p-10 rounded-3xl bg-[#12141f]/70 border border-white/10 text-center space-y-3">
          <div class="w-14 h-14 rounded-2xl bg-white/5 text-slate-400 mx-auto flex items-center justify-center">
            <Film class="w-7 h-7" />
          </div>
          <h3 class="text-sm font-bold text-white">Your Watchlist is Empty</h3>
          <p class="text-xs text-slate-400 max-w-sm mx-auto">Bookmark movies, web series, and viral masala shorts to stream on the road without eating your mobile data.</p>
          <div class="flex items-center justify-center gap-3 pt-2">
            <router-link to="/movies" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow transition">
              Explore Movies →
            </router-link>
            <router-link to="/masala" class="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs shadow transition">
              Browse Masala Shorts 🔥
            </router-link>
          </div>
        </div>

      </div>

      <!-- ========================================================================= -->
      <!-- 🪙 TAB 2: NIOXCOINS & PASSENGER REWARDS HUB -->
      <!-- ========================================================================= -->
      <div v-if="activeTab === 'wallet'" class="space-y-6">
        
        <!-- Wallet Hero Banner -->
        <div class="p-6 rounded-3xl bg-gradient-to-r from-yellow-950/40 via-[#14151f] to-amber-950/30 border border-yellow-500/30 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="text-xs font-black uppercase text-yellow-400 tracking-wider">NX-Wallet Ecosystem</span>
              <span class="px-2 py-0.5 rounded text-[9px] font-bold bg-yellow-500/20 text-yellow-300">Zero-Data Wi-Fi Active</span>
            </div>
            <h2 class="text-3xl font-black text-white">{{ wallet.nioxCoinBalance.value }} <span class="text-xl text-yellow-400 font-bold">NioxCoins</span></h2>
            <p class="text-xs text-slate-300">Equivalent to ₹{{ wallet.rupeeEquivalent.value }} INR • Redeem for TakeBus ticket discounts & Highway Dhaba food vouchers.</p>
          </div>

          <div class="flex items-center gap-2.5">
            <router-link to="/wallet" class="px-5 py-2.5 rounded-2xl bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black text-xs shadow-lg transition active:scale-95">
              Open Full Wallet Hub ↗
            </router-link>
            <button @click="showQrModal = true" class="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white border border-white/10 transition cursor-pointer" title="QR Code">
              <QrCode class="w-4 h-4 text-yellow-400" />
            </button>
          </div>
        </div>

        <!-- 7-Day Streak & Daily Bonus Claim -->
        <div class="p-5 rounded-3xl bg-[#12141f] border border-white/10 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-sm font-black text-white flex items-center gap-2">
                <Flame class="w-4 h-4 text-orange-500" />
                <span>Daily Streaming Streak Rewards (Day {{ wallet.streakDay.value }} / 7)</span>
              </h3>
              <p class="text-xs text-slate-400">Stream cinema daily while traveling to unlock bonus NioxCoin tiers.</p>
            </div>
            <button 
              @click="claimDailyStreak"
              :disabled="wallet.isClaimedToday.value || isClaimingBonus"
              :class="[
                'px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer',
                wallet.isClaimedToday.value
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-yellow-500 hover:bg-yellow-400 text-slate-950 shadow-md active:scale-95'
              ]"
            >
              <CheckCircle2 v-if="wallet.isClaimedToday.value" class="w-3.5 h-3.5 text-emerald-400" />
              <Sparkles v-else class="w-3.5 h-3.5" />
              <span>{{ wallet.isClaimedToday.value ? 'Claimed Today' : `Claim Day ${wallet.streakDay.value} Bonus` }}</span>
            </button>
          </div>

          <!-- 7-Day Day Cards -->
          <div class="grid grid-cols-7 gap-2 pt-2">
            <div 
              v-for="day in 7" 
              :key="day"
              :class="[
                'p-2.5 rounded-2xl text-center border transition-all flex flex-col justify-between items-center',
                day < wallet.streakDay.value 
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' 
                  : (day === wallet.streakDay.value 
                      ? (wallet.isClaimedToday.value ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 ring-2 ring-emerald-500/30' : 'bg-yellow-500/20 border-yellow-500/40 text-yellow-300 ring-2 ring-yellow-500/30 animate-pulse') 
                      : 'bg-white/5 border-white/5 text-slate-500')
              ]"
            >
              <span class="text-[10px] font-bold uppercase">D{{ day }}</span>
              <span class="text-xs font-black my-1">+{{ 10 + (day * 2) }}</span>
              <Check v-if="day < wallet.streakDay.value" class="w-3.5 h-3.5 text-emerald-400" />
              <Coins v-else class="w-3.5 h-3.5" :class="day === wallet.streakDay.value ? 'text-yellow-400' : 'text-slate-600'" />
            </div>
          </div>
        </div>

        <!-- Category Spend Breakdown -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- Breakdown Bars -->
          <div class="p-5 rounded-3xl bg-[#12141f] border border-white/10 space-y-3">
            <h3 class="text-sm font-black text-white">Ecosystem Rewards & Spend Breakdown</h3>
            <div class="space-y-2.5 pt-1">
              <div v-for="item in wallet.categoryBreakdown.value" :key="item.category" class="space-y-1">
                <div class="flex items-center justify-between text-xs">
                  <span class="text-slate-300 font-semibold">{{ item.category }}</span>
                  <span class="text-slate-400 font-mono">{{ item.amount }} Coins ({{ item.percentage }}%)</span>
                </div>
                <div class="w-full h-2 rounded-full bg-white/5 overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-yellow-500 to-amber-500 rounded-full" :style="{ width: `${item.percentage}%` }"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Recent Transactions -->
          <div class="p-5 rounded-3xl bg-[#12141f] border border-white/10 space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-black text-white">Recent Transactions</h3>
              <router-link to="/wallet" class="text-xs font-bold text-yellow-400 hover:underline">View All</router-link>
            </div>
            <div class="space-y-2 overflow-y-auto max-h-60 pr-1 custom-scrollbar">
              <div v-if="!wallet.transactions.value || wallet.transactions.value.length === 0" class="text-xs text-slate-500 text-center py-4">
                No recent transactions
              </div>
              <div 
                v-else
                v-for="txn in wallet.transactions.value.slice(0, 4)" 
                :key="txn.id"
                class="p-2.5 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between"
              >
                <div>
                  <p class="text-xs font-bold text-white">{{ txn.title }}</p>
                  <p class="text-[10px] text-slate-400">{{ txn.date }} • {{ txn.category }}</p>
                </div>
                <span :class="['text-xs font-black', txn.type === 'earned' ? 'text-emerald-400' : 'text-rose-400']">
                  {{ txn.type === 'earned' ? '+' : '-' }}{{ txn.amount }} Coins
                </span>
              </div>
            </div>
          </div>
        </div>

      </div>

      <!-- ========================================================================= -->
      <!-- 🚌 TAB 3: TAKEBUS TRIPS & TICKETS -->
      <!-- ========================================================================= -->
      <div v-if="activeTab === 'travel'" class="space-y-4">
        
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base sm:text-lg font-black text-white">TakeBus Digital PNR Passes</h2>
            <p class="text-xs text-slate-400">Live ticket bookings, seat allocation, and highway food halt vouchers.</p>
          </div>

          <button 
            @click="launchEcosystem('takebus')"
            class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition active:scale-95 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <Ticket class="w-3.5 h-3.5" />
            <span>Book New Bus Ticket →</span>
          </button>
        </div>

        <div v-if="tickets.length > 0" class="space-y-3">
          <div 
            v-for="t in tickets" 
            :key="t.id || t.pnr_number"
            class="p-5 rounded-3xl bg-[#12141f] border border-white/10 hover:border-emerald-500/40 shadow-xl transition space-y-4"
          >
            <!-- Top Strip: PNR & Status -->
            <div class="flex items-center justify-between border-b border-white/5 pb-3">
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-mono font-black text-xs border border-emerald-500/30">
                  PNR: {{ t.pnr_number }}
                </span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white/5 text-slate-300">
                  Confirmed Trip
                </span>
              </div>
              <span class="text-sm font-black text-emerald-400">₹{{ t.total_fare || 1850 }}</span>
            </div>

            <!-- Route & Bus Operator -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 class="text-sm font-extrabold text-white flex items-center gap-2">
                  <span>{{ t.from_city || 'Patna' }}</span>
                  <ArrowRight class="w-3.5 h-3.5 text-slate-400" />
                  <span>{{ t.to_city || 'Siliguri' }}</span>
                </h4>
                <p class="text-xs text-slate-400 mt-0.5">{{ t.bus_name || 'TakeBus Royal Star Multi-Axle Volvo AC Sleeper' }}</p>
              </div>

              <div class="flex items-center gap-3 text-xs text-slate-300">
                <div class="p-2 rounded-xl bg-white/5 border border-white/5">
                  <span class="text-[10px] text-slate-400 block">Seat</span>
                  <span class="font-bold text-white">{{ Array.isArray(t.seat_numbers) ? t.seat_numbers.join(', ') : (t.seat_numbers || 'L1, L2') }}</span>
                </div>
                <div class="p-2 rounded-xl bg-white/5 border border-white/5">
                  <span class="text-[10px] text-slate-400 block">Departure</span>
                  <span class="font-bold text-white">{{ t.departure_time || 'Today, 08:30 PM' }}</span>
                </div>
              </div>
            </div>

            <!-- Current Transit Stop Indicator -->
            <div v-if="t.current_stop" class="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-xs">
              <span class="text-emerald-300 font-semibold flex items-center gap-1.5">
                <MapPin class="w-3.5 h-3.5 text-emerald-400" />
                <span>Current Bus Corridor: {{ t.current_stop }}</span>
              </span>
              <span class="text-[10px] font-bold text-slate-400">Zero-Data Wi-Fi Online</span>
            </div>

          </div>
        </div>

        <div v-else class="p-8 rounded-3xl bg-[#12141f] border border-white/10 text-center space-y-2">
          <Bus class="w-10 h-10 text-slate-500 mx-auto" />
          <h3 class="text-sm font-bold text-white">No Active Bus Trips Found</h3>
          <p class="text-xs text-slate-400">Book your next express interstate bus trip on TakeBus with zero booking fees and cashback.</p>
        </div>

      </div>

      <!-- ========================================================================= -->
      <!-- ⚙️ TAB 4: ACCOUNT SETTINGS & PLAYBACK PREFERENCES -->
      <!-- ========================================================================= -->
      <div v-if="activeTab === 'settings'" class="space-y-5">
        
        <!-- Video Playback & Quality Controls -->
        <div class="p-5 sm:p-6 rounded-3xl bg-[#12141f] border border-white/10 space-y-4">
          <div class="flex items-center gap-2.5">
            <Sliders class="w-5 h-5 text-blue-400" />
            <div>
              <h3 class="text-sm font-black text-white">Streaming & Playback Preferences</h3>
              <p class="text-xs text-slate-400">Customize default resolution and offline edge entertainment behavior.</p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <!-- Video Quality Preference -->
            <div class="p-4 rounded-2xl bg-[#090a0f] border border-white/5 space-y-2">
              <label class="block text-xs font-bold text-slate-300">Default Video Resolution</label>
              <div class="grid grid-cols-2 gap-2">
                <button
                  v-for="q in ['Auto', '1080p', '720p', 'Data Saver']"
                  :key="q"
                  @click="savePreference('quality', q)"
                  :class="[
                    'py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer border',
                    preferences.quality === q
                      ? 'bg-blue-600 text-white border-blue-500 shadow'
                      : 'bg-white/5 text-slate-400 hover:text-white border-white/5'
                  ]"
                >
                  {{ q }}
                </button>
              </div>
            </div>

            <!-- Audio Language Preference -->
            <div class="p-4 rounded-2xl bg-[#090a0f] border border-white/5 space-y-2">
              <label class="block text-xs font-bold text-slate-300">Preferred Audio Language</label>
              <select 
                v-model="preferences.audioLanguage" 
                @change="savePreference('audioLanguage', preferences.audioLanguage)"
                class="w-full bg-[#12141f] border border-white/10 text-white text-xs px-3.5 py-2.5 rounded-xl focus:border-blue-500 focus:outline-none transition"
              >
                <option value="Hindi">Hindi (Original)</option>
                <option value="Bhojpuri">Bhojpuri Regional</option>
                <option value="Maithili">Maithili</option>
                <option value="English">English</option>
                <option value="Bengali">Bengali</option>
              </select>
              <p class="text-[10px] text-slate-500">Audio tracks will automatically switch when regional dubs are available.</p>
            </div>
          </div>

          <!-- Toggles -->
          <div class="pt-2 border-t border-white/5 space-y-3">
            <div class="flex items-center justify-between">
              <div>
                <h4 class="text-xs font-bold text-white">Autoplay Next Episode</h4>
                <p class="text-[11px] text-slate-400">Automatically launch the next web series episode after countdown.</p>
              </div>
              <input 
                type="checkbox" 
                v-model="preferences.autoplay" 
                @change="savePreference('autoplay', preferences.autoplay)"
                class="w-4 h-4 accent-blue-600 rounded cursor-pointer" 
              />
            </div>

            <div class="flex items-center justify-between">
              <div>
                <h4 class="text-xs font-bold text-white">Prefer Zero-Data Bus Wi-Fi Stream</h4>
                <p class="text-[11px] text-slate-400">Stream directly from local bus media edge server when aboard passenger buses.</p>
              </div>
              <input 
                type="checkbox" 
                v-model="preferences.wifiOnly" 
                @change="savePreference('wifiOnly', preferences.wifiOnly)"
                class="w-4 h-4 accent-blue-600 rounded cursor-pointer" 
              />
            </div>
          </div>
        </div>

        <!-- Dynamic CMS & Legal Policies Engine -->
        <div class="p-5 sm:p-6 rounded-3xl bg-[#12141f] border border-white/10 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="text-sm font-black text-white flex items-center gap-2">
                <FileText class="w-4 h-4 text-blue-400" />
                <span>Legal Policies &amp; Platform Guidelines</span>
              </h3>
              <p class="text-xs text-slate-400 mt-0.5">
                Official terms, insurance, and transit regulations synced dynamically with NIOX Cloud.
              </p>
            </div>
            <a
              href="https://admin-app.test/cms-pages"
              target="_blank"
              class="text-[10px] font-bold text-slate-500 hover:text-blue-400 flex items-center gap-1 transition"
            >
              <span>Admin CMS</span>
              <ExternalLink class="w-2.5 h-2.5" />
            </a>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
            <router-link
              v-for="p in cmsPages"
              :key="p.slug"
              :to="`/page/${p.slug}`"
              class="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 hover:border-blue-500/30 transition group flex flex-col justify-between"
            >
              <div>
                <div class="flex items-center justify-between gap-1 mb-1.5">
                  <span class="text-[9px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    {{ p.is_predefined ? 'Core Policy' : 'Custom Page' }}
                  </span>
                  <ChevronRight class="w-3.5 h-3.5 text-slate-600 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-transform" />
                </div>
                <h4 class="text-xs font-bold text-white group-hover:text-blue-300 leading-snug">
                  {{ p.title }}
                </h4>
                <p class="text-[10px] text-slate-400 line-clamp-2 mt-1">
                  {{ p.excerpt || p.subtitle || 'Read official documentation and guidelines.' }}
                </p>
              </div>
            </router-link>
          </div>
        </div>

        <!-- Ecosystem Single Sign-On Shortcuts -->
        <div class="p-5 sm:p-6 rounded-3xl bg-[#12141f] border border-white/10 space-y-3">
          <h3 class="text-sm font-black text-white">Connected Ecosystem Services</h3>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <button type="button" @click="launchEcosystem('takebus')" class="p-3 rounded-2xl bg-white/5 hover:bg-emerald-600/15 border border-white/5 hover:border-emerald-500/30 transition flex items-center justify-between group text-left cursor-pointer">
              <div>
                <p class="text-xs font-bold text-white group-hover:text-emerald-300">TakeBus.in</p>
                <p class="text-[10px] text-slate-400">Bus Ticket Booking</p>
              </div>
              <ExternalLink class="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400" />
            </button>

            <button type="button" @click="launchEcosystem('creator')" class="p-3 rounded-2xl bg-white/5 hover:bg-rose-600/15 border border-white/5 hover:border-rose-500/30 transition flex items-center justify-between group text-left cursor-pointer">
              <div>
                <p class="text-xs font-bold text-white group-hover:text-rose-300">Creator Studio</p>
                <p class="text-[10px] text-slate-400">Upload & 100% Monetize</p>
              </div>
              <ExternalLink class="w-3.5 h-3.5 text-slate-500 group-hover:text-rose-400" />
            </button>

            <button type="button" @click="launchEcosystem('ads')" class="p-3 rounded-2xl bg-white/5 hover:bg-purple-600/15 border border-white/5 hover:border-purple-500/30 transition flex items-center justify-between group text-left cursor-pointer">
              <div>
                <p class="text-xs font-bold text-white group-hover:text-purple-300">NIOX Ads Portal</p>
                <p class="text-[10px] text-slate-400">High-CPM Corridor Ads</p>
              </div>
              <ExternalLink class="w-3.5 h-3.5 text-slate-500 group-hover:text-purple-400" />
            </button>
          </div>
        </div>

        <!-- Danger Zone / Sign Out -->
        <div class="p-5 rounded-3xl bg-rose-950/20 border border-rose-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 class="text-xs font-bold text-white">Sign Out from this Device</h4>
            <p class="text-[11px] text-slate-400">Your watchlist and wallet balance are safely preserved on the NIOX cloud ledger.</p>
          </div>
          <button 
            @click="handleSignOut"
            class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md transition active:scale-95 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <Lock class="w-3.5 h-3.5 text-white" />
            <span>Confirm Sign Out</span>
          </button>
        </div>

        <!-- Danger Zone / Delete Account (Google Play Compliance) -->
        <div class="p-5 rounded-3xl bg-red-950/30 border border-red-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1">
            <h4 class="text-xs font-black text-red-300 flex items-center gap-1.5">
              <Trash2 class="w-3.5 h-3.5 text-red-400" />
              <span>Permanently Delete Account &amp; Personal Data</span>
            </h4>
            <p class="text-[11px] text-slate-400 max-w-xl">
              Permanently erase your passenger profile, phone number, TakeBus ticket history, NioxCoin balance, and streaming history. Required under Google Play &amp; data privacy regulations. This action cannot be undone.
            </p>
          </div>
          <button 
            @click="openDeleteAccountModal"
            class="px-5 py-2.5 rounded-xl bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 text-xs font-bold transition active:scale-95 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shrink-0"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span>Delete Account</span>
          </button>
        </div>

      </div>

    </div>

    <!-- ========================================================================= -->
    <!-- 📱 BOARDING PASS QR MODAL -->
    <!-- ========================================================================= -->
    <div 
      v-if="showQrModal"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in"
      @click.self="showQrModal = false"
    >
      <div class="w-full max-w-sm bg-[#12141f] border border-white/15 rounded-3xl p-6 shadow-2xl space-y-4 text-center relative">
        <button 
          @click="showQrModal = false"
          class="absolute top-4 right-4 p-1.5 rounded-xl bg-white/5 text-slate-400 hover:text-white"
        >
          <X class="w-4 h-4" />
        </button>

        <div class="w-12 h-12 rounded-2xl bg-purple-500/20 text-purple-400 border border-purple-500/30 mx-auto flex items-center justify-center">
          <QrCode class="w-6 h-6" />
        </div>

        <div>
          <h3 class="text-base font-black text-white">Passenger Digital Pass</h3>
          <p class="text-xs text-slate-400 mt-0.5">Show this to conductor for instant bus boarding & meal check-in.</p>
        </div>

        <!-- QR Display Simulation -->
        <div class="p-4 bg-white rounded-2xl inline-block shadow-inner mx-auto">
          <img 
            :src="`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(formattedPassengerId)}`" 
            alt="Boarding QR Code" 
            class="w-40 h-40 object-contain mx-auto" 
          />
        </div>

        <div class="space-y-1">
          <p class="text-xs font-mono font-bold text-white">{{ formattedPassengerId }}</p>
          <p class="text-[10px] text-slate-500">{{ profile.name }} • {{ profile.phone }}</p>
        </div>

        <button 
          @click="showQrModal = false"
          class="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-bold text-xs transition"
        >
          Close Pass
        </button>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- ⚠️ PERMANENT DELETE ACCOUNT CONFIRMATION MODAL (Google Play Compliance) -->
    <!-- ========================================================================= -->
    <div 
      v-if="showDeleteAccountModal"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in"
      @click.self="closeDeleteAccountModal"
    >
      <div class="w-full max-w-lg bg-[#12141f] border border-red-500/30 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 text-left relative overflow-hidden">
        
        <!-- Red Header Ambient Glow -->
        <div class="absolute -top-16 -right-16 w-44 h-44 rounded-full bg-red-600/20 blur-[60px] pointer-events-none"></div>

        <!-- ======================================================= -->
        <!-- STEP 1: Confirmation of what they will loose + Checkbox -->
        <!-- ======================================================= -->
        <div v-if="deleteStep === 1" class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="w-12 h-12 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center shrink-0">
              <AlertCircle class="w-6 h-6" />
            </div>
            <button 
              @click="closeDeleteAccountModal"
              class="p-1.5 rounded-xl bg-white/5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <div>
            <h3 class="text-lg font-black text-white">Permanently Delete Account?</h3>
            <p class="text-xs text-slate-400 mt-0.5">
              Please review all account items and personal assets that you will <span class="text-red-400 font-bold uppercase">permanently loose</span>:
            </p>
          </div>

          <!-- 5 Required Data Loss Items Breakdown -->
          <div class="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar pr-1">
            
            <!-- 1. All Data History -->
            <div class="p-3 rounded-2xl bg-red-950/20 border border-red-500/20 flex items-start gap-3">
              <div class="p-2 rounded-xl bg-red-500/20 text-red-400 shrink-0 mt-0.5">
                <Clock class="w-4 h-4" />
              </div>
              <div>
                <h5 class="text-xs font-bold text-white">All Data History</h5>
                <p class="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  Streaming history, watch sessions, playback timestamps, authorized device links, and edge Wi-Fi logs.
                </p>
              </div>
            </div>

            <!-- 2. Wishlist -->
            <div class="p-3 rounded-2xl bg-red-950/20 border border-red-500/20 flex items-start gap-3">
              <div class="p-2 rounded-xl bg-red-500/20 text-red-400 shrink-0 mt-0.5">
                <Heart class="w-4 h-4" />
              </div>
              <div>
                <h5 class="text-xs font-bold text-white">Wishlist &amp; Saved Titles</h5>
                <p class="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  All saved movies, web series, and masala video clips in your library ({{ watchlist.length }} saved titles).
                </p>
              </div>
            </div>

            <!-- 3. NioxCoin -->
            <div class="p-3 rounded-2xl bg-red-950/20 border border-red-500/20 flex items-start gap-3">
              <div class="p-2 rounded-xl bg-red-500/20 text-red-400 shrink-0 mt-0.5">
                <Coins class="w-4 h-4" />
              </div>
              <div>
                <h5 class="text-xs font-bold text-white">NioxCoin Rewards Balance</h5>
                <p class="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  All accumulated {{ wallet.nioxCoinBalance.value }} Coins (≈ ₹{{ wallet.rupeeEquivalent.value }}), streak multipliers, and daily rewards.
                </p>
              </div>
            </div>

            <!-- 4. Booking History -->
            <div class="p-3 rounded-2xl bg-red-950/20 border border-red-500/20 flex items-start gap-3">
              <div class="p-2 rounded-xl bg-red-500/20 text-red-400 shrink-0 mt-0.5">
                <Ticket class="w-4 h-4" />
              </div>
              <div>
                <h5 class="text-xs font-bold text-white">Booking History &amp; Bus Tickets</h5>
                <p class="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  All past and active TakeBus PNR bookings ({{ tickets.length }} journeys), seat numbers, and boarding QR passes.
                </p>
              </div>
            </div>

            <!-- 5. All Orders -->
            <div class="p-3 rounded-2xl bg-red-950/20 border border-red-500/20 flex items-start gap-3">
              <div class="p-2 rounded-xl bg-red-500/20 text-red-400 shrink-0 mt-0.5">
                <ShoppingBag class="w-4 h-4" />
              </div>
              <div>
                <h5 class="text-xs font-bold text-white">All Orders &amp; Transactions</h5>
                <p class="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                  Highway food halt dining meal orders, travel loan history, and payment invoices.
                </p>
              </div>
            </div>

          </div>

          <!-- Checkbox (Default: NOT CHECKED) -->
          <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1">
            <label class="flex items-start gap-3 cursor-pointer">
              <input 
                type="checkbox" 
                v-model="deleteUnderstood" 
                class="w-4 h-4 mt-0.5 accent-red-600 rounded cursor-pointer shrink-0" 
              />
              <span class="text-xs text-slate-300 font-medium select-none">
                I understand and confirm that I will permanently loose <strong class="text-white">All Data History, Wishlist, NioxCoin, Booking history, and All Orders</strong>.
              </span>
            </label>
          </div>

          <!-- Actions -->
          <div class="flex items-center justify-end gap-3 pt-2">
            <button 
              @click="closeDeleteAccountModal"
              class="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-bold transition cursor-pointer"
            >
              Cancel
            </button>

            <button 
              @click="requestDeleteOtp"
              :disabled="!deleteUnderstood || isSendingOtp"
              :class="[
                'px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg',
                deleteUnderstood && !isSendingOtp
                  ? 'bg-red-600 hover:bg-red-500 text-white cursor-pointer active:scale-95 shadow-red-600/30'
                  : 'bg-red-950/40 text-red-400/50 border border-red-500/20 cursor-not-allowed'
              ]"
            >
              <RefreshCw v-if="isSendingOtp" class="w-3.5 h-3.5 animate-spin" />
              <ArrowRight v-else class="w-3.5 h-3.5" />
              <span>{{ isSendingOtp ? 'Sending OTP...' : 'Confirm & Send OTP' }}</span>
            </button>
          </div>
        </div>

        <!-- ======================================================= -->
        <!-- STEP 2: OTP Verification & Permanent Data Deletion      -->
        <!-- ======================================================= -->
        <div v-else class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="w-12 h-12 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center shrink-0">
              <ShieldCheck class="w-6 h-6" />
            </div>
            <button 
              @click="closeDeleteAccountModal"
              class="p-1.5 rounded-xl bg-white/5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <div>
            <h3 class="text-lg font-black text-white">Enter OTP to Confirm Deletion</h3>
            <p class="text-xs text-slate-400 mt-1">
              To verify and permanently delete your account, enter the 4-digit code dispatched to:
              <span class="text-white font-mono font-bold ml-1">+91 {{ profile.phone || user.phone || 'XXXXXXXXXX' }}</span>
            </p>
          </div>

          <!-- Demo OTP Quick Fill in Development -->
          <div v-if="demoDeleteOtp" class="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between text-xs text-blue-300">
            <span>Test OTP Code:</span>
            <button 
              @click="deleteOtp = demoDeleteOtp" 
              class="font-mono font-bold bg-blue-500/20 px-2 py-0.5 rounded text-blue-200 hover:bg-blue-500/30 transition cursor-pointer"
            >
              {{ demoDeleteOtp }} (Auto-fill)
            </button>
          </div>

          <!-- OTP Input -->
          <div class="space-y-2">
            <label class="block text-[11px] font-bold uppercase text-slate-400">Enter 4-Digit Verification Code</label>
            <input 
              type="text" 
              v-model="deleteOtp" 
              maxlength="6"
              placeholder="• • • •"
              class="w-full bg-[#08090e] border border-white/10 text-white text-center text-2xl tracking-[0.5em] font-mono py-3 rounded-2xl focus:border-red-500 focus:outline-none transition shadow-inner"
              autofocus
            />
          </div>

          <!-- Resend Timer & Back -->
          <div class="flex items-center justify-between text-xs text-slate-400 pt-1">
            <button 
              @click="deleteStep = 1" 
              class="text-slate-400 hover:text-white flex items-center gap-1 transition cursor-pointer text-[11px]"
            >
              <ArrowLeft class="w-3 h-3" />
              <span>Back to review</span>
            </button>

            <button 
              v-if="otpCountdown === 0" 
              @click="requestDeleteOtp" 
              class="text-blue-400 hover:text-blue-300 font-semibold cursor-pointer text-[11px]"
            >
              Resend OTP Code
            </button>
            <span v-else class="text-slate-500 text-[11px]">
              Resend in {{ otpCountdown }}s
            </span>
          </div>

          <!-- Actions -->
          <div class="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
            <button 
              @click="closeDeleteAccountModal"
              class="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-bold transition cursor-pointer"
              :disabled="isDeletingAccount"
            >
              Cancel
            </button>

            <button 
              @click="executeAccountDeletion"
              :disabled="deleteOtp.trim().length < 4 || isDeletingAccount"
              :class="[
                'px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg',
                deleteOtp.trim().length >= 4 && !isDeletingAccount
                  ? 'bg-red-600 hover:bg-red-500 text-white cursor-pointer active:scale-95 shadow-red-600/30'
                  : 'bg-red-950/40 text-red-400/50 border border-red-500/20 cursor-not-allowed'
              ]"
            >
              <RefreshCw v-if="isDeletingAccount" class="w-3.5 h-3.5 animate-spin" />
              <Trash2 v-else class="w-3.5 h-3.5" />
              <span>{{ isDeletingAccount ? 'Permanently Deleting...' : 'Verify OTP & Delete All Data' }}</span>
            </button>
          </div>
        </div>

      </div>
    </div>

  </div>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.02);
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.15);
  border-radius: 4px;
}
</style>