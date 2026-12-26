<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/store/useAuth'
import { useWallet } from '@/store/useWallet'
import { connectionState, checkEdgeConnectivity } from '@/store/api'
import { 
  Home, Film, Tv, Flame, Bus, User, Search, 
  Wifi, Ticket, Utensils, Sparkles, LogOut, LogIn, Lock,
  Menu, X, ExternalLink, Bookmark, Compass, Radio,
  Layers, ChevronRight, ShieldCheck, HelpCircle, Laptop, Coins, QrCode, FileText, Check
} from 'lucide-vue-next'
import CmsService from '@/services/cms.service'
import { openEcosystemApp as launchEcosystemApp, getEcosystemBaseUrl } from '@/utils/ecosystem'

const isScrolled = ref(false)
const isSidebarOpen = ref(false)
const route = useRoute()
const router = useRouter()
const { isAuthenticated, logout, user } = useAuth()
const { nioxCoinBalance, fetchWallet } = useWallet()
const isProbing = ref(false)
const cmsPages = ref([])

const walletAmount = computed(() => {
  const direct = user.value?.wallet_balance ?? user.value?.niox_coins ?? user.value?.coins
  if (direct !== undefined && direct !== null && !isNaN(parseInt(direct, 10))) {
    return parseInt(direct, 10)
  }
  return nioxCoinBalance.value || 0
})

const handleScroll = () => {
  isScrolled.value = window.scrollY > 25
}

// Close mobile sidebar whenever route changes
watch(() => route.fullPath, () => {
  isSidebarOpen.value = false
})

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value
  if (isSidebarOpen.value) {
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = ''
  }
}

const closeSidebar = () => {
  isSidebarOpen.value = false
  document.body.style.overflow = ''
}

const openTravelWifiModal = () => {
  closeSidebar()
  window.dispatchEvent(new CustomEvent('open-travel-wifi-modal', { detail: { step: 'scanner' } }))
}

const triggerProbe = async () => {
  isProbing.value = true
  await checkEdgeConnectivity()
  setTimeout(() => {
    isProbing.value = false
  }, 800)
}

const handleAuthAction = () => {
  closeSidebar()
  if (isAuthenticated.value) {
    logout()
    router.push('/login')
  } else {
    router.push('/login')
  }
}

const openEcosystemApp = async (targetApp, path = '') => {
  closeSidebar()
  await launchEcosystemApp(targetApp, {
    path,
    user: isAuthenticated.value ? user.value : null
  })
}

const openExternalApp = (url) => {
  if (url.includes('takebus.in') || url.includes('niox-ticket')) return openEcosystemApp('takebus')
  if (url.includes('ads.') || url.includes('ads-app')) return openEcosystemApp('ads')
  if (url.includes('creators.') || url.includes('creators-app')) return openEcosystemApp('creator')
  if (url.includes('restaurant')) return openEcosystemApp('restaurant')
  if (url.includes('partner') || url.includes('bus-operator')) return openEcosystemApp('partner')
  closeSidebar()
  window.open(url, '_blank', 'noopener,noreferrer')
}

const openTakeBus = (path = '') => {
  openEcosystemApp('takebus', path)
}

const takebusLabelUrl = computed(() => getEcosystemBaseUrl('takebus'))

const drawerPlatformPages = computed(() => {
  const matched = cmsPages.value.filter(p => {
    const s = (p.slug || '').toLowerCase()
    return s.includes('about') || s.includes('contact') || s.includes('company')
  })
  return matched.length ? matched : [{ slug: 'about-us', title: 'About NIOX Play & Transit Media Network' }]
})

const drawerLegalPages = computed(() => {
  const matched = cmsPages.value.filter(p => {
    const s = (p.slug || '').toLowerCase()
    return s.includes('privacy') || s.includes('terms') || s.includes('security')
  })
  return matched.length
    ? matched
    : [
        { slug: 'privacy-policy', title: 'Privacy Policy & Data Security' },
        { slug: 'terms-of-service', title: 'Terms of Service & Platform Guidelines' }
      ]
})

const drawerTravelPolicies = computed(() => {
  const matched = cmsPages.value.filter(p => {
    const s = (p.slug || '').toLowerCase()
    return s.includes('refund') || s.includes('cancel') || s.includes('insurance') || s.includes('loan')
  })
  return matched.length
    ? matched
    : [
        { slug: 'refund-cancellation-policy', title: 'Cancellation, Refund & Rescheduling Policy' },
        { slug: 'travel-insurance-policy', title: 'Travel Insurance Coverage & Claim Guidelines' },
        { slug: 'instant-loan-terms-faq', title: 'Travel Instant Loan & Pay-Later FAQ' }
      ]
})

const drawerCustomPages = computed(() => {
  const used = new Set([
    ...drawerPlatformPages.value.map(p => p.slug),
    ...drawerLegalPages.value.map(p => p.slug),
    ...drawerTravelPolicies.value.map(p => p.slug)
  ])
  return cmsPages.value.filter(p => !used.has(p.slug))
})

onMounted(async () => {
  window.addEventListener('scroll', handleScroll)
  if (isAuthenticated.value) {
    fetchWallet()
  }
  try {
    cmsPages.value = await CmsService.getPages('nioxplayapp')
  } catch (err) {
    console.error('Navbar CMS fetch error:', err)
  }
})

watch(() => isAuthenticated.value, (authed) => {
  if (authed) fetchWallet()
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
  document.body.style.overflow = ''
})
</script>

<template>
  <!-- ========================================================================= -->
  <!-- 1. MOBILE TOP NAVIGATION HEADER -->
  <!-- ========================================================================= -->
  <header 
    :class="[
      'md:hidden fixed top-0 left-0 right-0 z-40 transition-all duration-300 px-3.5 pb-2.5 flex items-center justify-between',
      isScrolled 
        ? 'bg-[#090a0f]/95 backdrop-blur-2xl shadow-[0_4px_30px_rgba(0,0,0,0.8)] border-b border-white/10' 
        : 'bg-gradient-to-b from-[#090a0f] via-[#090a0f]/90 to-transparent'
    ]"
    :style="{ paddingTop: 'max(10px, calc(10px + env(safe-area-inset-top, 0px)))' }"
  >
    <!-- Left: Hamburger Menu + Logo -->
    <div class="flex items-center gap-2.5">
      <button 
        @click="toggleSidebar" 
        class="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 active:scale-95 transition-all"
        aria-label="Open Navigation Menu"
      >
        <Menu class="w-5 h-5 text-blue-400" />
      </button>

      <router-link to="/" class="flex items-center">
        <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="w-8 h-8 object-contain" />
      </router-link>
    </div>

    <!-- Right: Bus Wi-Fi / QR Code + Search -->
    <div class="flex items-center gap-2 shrink-0">
      <!-- Connected to Bus Wi-Fi: Bus Icon with Tick -->
      <button
        v-if="connectionState.isEdgeReachable"
        @click="openTravelWifiModal"
        class="relative p-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)] active:scale-95 transition-all"
        title="Connected to NioxPlay Bus Wi-Fi"
        aria-label="Connected to NioxPlay Bus Wi-Fi"
      >
        <Bus class="w-4 h-4 text-emerald-400" />
        <span class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border border-[#090a0f] flex items-center justify-center">
          <Check class="w-2.5 h-2.5 text-white" stroke-width="3" />
        </span>
      </button>

      <!-- Not Connected: QR Code Scanner Button -->
      <button 
        v-else
        @click="openTravelWifiModal"
        class="p-2 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-300 active:scale-95 transition-all"
        title="Connect to NioxPlay Free Wi-Fi"
        aria-label="Connect to NioxPlay Free Wi-Fi"
      >
        <QrCode class="w-4 h-4" />
      </button>

      <!-- Search Button -->
      <router-link to="/search" class="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 active:scale-95 transition-all">
        <Search class="w-4 h-4" />
      </router-link>
    </div>
  </header>

  <!-- ========================================================================= -->
  <!-- 2. MOBILE SLIDE-OUT SIDEBAR DRAWER -->
  <!-- ========================================================================= -->
  <!-- Backdrop Overlay -->
  <div 
    v-if="isSidebarOpen"
    @click="closeSidebar"
    class="md:hidden fixed inset-0 bg-black/75 backdrop-blur-sm z-50 transition-opacity duration-300 animate-fade-in"
  ></div>

  <!-- Slide-in Drawer Container -->
  <div 
    :class="[
      'md:hidden fixed top-0 left-0 bottom-0 w-[86%] max-w-[340px] bg-[#0c0e14] border-r border-white/10 shadow-[10px_0_50px_rgba(0,0,0,0.9)] z-50 transform transition-transform duration-300 ease-out flex flex-col',
      isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
    ]"
  >
    <!-- Drawer Header -->
    <div 
      class="p-4 border-b border-white/10 flex items-center justify-between bg-slate-950/60 backdrop-blur-md"
      :style="{ paddingTop: 'max(16px, calc(16px + env(safe-area-inset-top, 0px)))' }"
    >
      <div class="flex items-center gap-2.5">
        <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="w-8 h-8 object-contain" />
        <div>
          <img src="@/assets/logo/logo-text.png" alt="NIOX Play" class="h-5.5 object-contain" />
          <p class="text-[9px] text-gray-400 font-medium tracking-wide mt-0.5">Entertainment & Ecosystem Hub</p>
        </div>
      </div>
      <button 
        @click="closeSidebar" 
        class="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/5 active:scale-95 transition-all"
        aria-label="Close Sidebar"
      >
        <X class="w-5 h-5" />
      </button>
    </div>

    <!-- Drawer Scrollable Content -->
    <div class="flex-1 overflow-y-auto px-4 py-4 space-y-5 custom-scrollbar">
      
      <!-- User Account & Wallet Card -->
      <div class="p-3.5 rounded-2xl bg-gradient-to-br from-white/[0.07] to-white/[0.02] border border-white/10 shadow-lg">
        <div v-if="isAuthenticated" class="space-y-3">
          <div class="flex items-center gap-3">
            <!-- User Avatar (Image or Circular User SVG Icon fallback) -->
            <img 
              v-if="user?.user_image || user?.image || user?.avatar" 
              :src="user.user_image || user.image || user.avatar" 
              alt="User" 
              class="w-11 h-11 rounded-full border-2 border-blue-500/50 object-cover shadow-md shrink-0" 
              @error="e => e.target.style.display = 'none'"
            />
            <div 
              v-else 
              class="w-11 h-11 rounded-full border-2 border-blue-500/50 bg-blue-600/20 text-blue-400 flex items-center justify-center shadow-md shrink-0"
            >
              <User class="w-6 h-6" />
            </div>
            <div class="flex-1 min-w-0">
              <h3 class="text-sm font-bold text-white truncate">{{ user?.name || 'Valued Passenger' }}</h3>
              <p class="text-[11px] text-gray-400 truncate">{{ user?.phone ? `+91 ${user.phone}` : (user?.email || 'NIOX Member') }}</p>
            </div>
            <router-link to="/myspace" @click="closeSidebar" class="p-2 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 hover:bg-blue-600 hover:text-white transition-all">
              <ChevronRight class="w-4 h-4" />
            </router-link>
          </div>

          <!-- Quick Wallet Action Bar -->
          <router-link 
            to="/wallet" 
            @click="closeSidebar"
            class="flex items-center justify-between p-2.5 rounded-xl bg-gradient-to-r from-yellow-500/15 via-amber-500/10 to-transparent border border-yellow-500/30 text-yellow-300 hover:border-yellow-500/50 transition-all"
          >
            <div class="flex items-center gap-2">
              <div class="p-1.5 rounded-lg bg-yellow-500/20 text-yellow-400">
                <Coins class="w-4 h-4" />
              </div>
              <div>
                <span class="text-xs font-black text-white">{{ walletAmount }} NioxCoins</span>
                <span class="text-[10px] text-yellow-400/80 block">Tap for QR & CashBack</span>
              </div>
            </div>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-500 text-slate-950 shadow">
              Open Wallet ↗
            </span>
          </router-link>
        </div>

        <div v-else class="flex flex-col gap-2.5 text-center">
          <div class="flex items-center gap-2 justify-center text-blue-400 text-xs font-bold">
            <Sparkles class="w-4 h-4 animate-spin-slow" />
            <span>Sign in for NioxCoins & Unlimited Streaming</span>
          </div>
          <button 
            @click="handleAuthAction" 
            class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs tracking-wider shadow-[0_0_20px_rgba(59,130,246,0.4)] flex items-center justify-center gap-2 active:scale-98 transition-all"
          >
            <LogIn class="w-4 h-4" />
            <span>Login</span>
          </button>
        </div>
      </div>

      <!-- ========================================================================= -->
      <!-- 🎬 1. TOP SECTION: NIOXPLAY ENTERTAINMENT (MUST BE ON TOP) -->
      <!-- ========================================================================= -->
      <div class="space-y-1">
        <div class="flex items-center justify-between px-1 mb-1.5">
          <span class="text-[10px] font-black uppercase tracking-widest text-blue-400">NioxPlay Entertainment</span>
          <span class="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">Streaming</span>
        </div>

        <!-- 🔍 Search (ON TOP) -->
        <router-link 
          to="/search" 
          @click="closeSidebar"
          class="flex items-center justify-between p-2.5 rounded-xl transition-all"
          :class="route.path === '/search' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold' : 'text-blue-400/90 hover:bg-blue-600/10'"
        >
          <div class="flex items-center gap-3">
            <Search class="w-4 h-4 text-blue-400" />
            <span class="text-xs font-bold text-blue-300">Search Catalog</span>
          </div>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">Quick</span>
        </router-link>
        
        <!-- Home -->
        <router-link 
          to="/" 
          @click="closeSidebar"
          class="flex items-center justify-between p-2.5 rounded-xl transition-all"
          :class="route.path === '/' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold' : 'text-gray-300 hover:bg-white/5'"
        >
          <div class="flex items-center gap-3">
            <Home class="w-4 h-4" />
            <span class="text-xs">Home</span>
          </div>
        </router-link>

        <!-- Movies -->
        <router-link 
          to="/movies" 
          @click="closeSidebar"
          class="flex items-center justify-between p-2.5 rounded-xl transition-all"
          :class="route.path.startsWith('/movies') || route.path.startsWith('/watch-movie') ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold' : 'text-gray-300 hover:bg-white/5'"
        >
          <div class="flex items-center gap-3">
            <Film class="w-4 h-4" />
            <span class="text-xs">Movies</span>
          </div>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">HD / 4K</span>
        </router-link>

        <!-- Web Series -->
        <router-link 
          to="/series" 
          @click="closeSidebar"
          class="flex items-center justify-between p-2.5 rounded-xl transition-all"
          :class="route.path.startsWith('/series') || route.path.startsWith('/shows') ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold' : 'text-gray-300 hover:bg-white/5'"
        >
          <div class="flex items-center gap-3">
            <Tv class="w-4 h-4" />
            <span class="text-xs">Web Series</span>
          </div>
        </router-link>

        <!-- Masala Shorts -->
        <router-link 
          to="/masala" 
          @click="closeSidebar"
          class="flex items-center justify-between p-2.5 rounded-xl transition-all"
          :class="route.path.startsWith('/masala') ? 'bg-orange-600/20 text-orange-400 border border-orange-500/30 font-bold' : 'text-orange-400/90 hover:bg-orange-600/10'"
        >
          <div class="flex items-center gap-3">
            <Flame class="w-4 h-4 text-orange-500" />
            <span class="text-xs font-bold text-orange-400">Masala Shorts</span>
          </div>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 font-black animate-pulse">HOT 🔥</span>
        </router-link>

        <!-- NX-Wallet -->
        <router-link 
          to="/wallet" 
          @click="closeSidebar"
          class="flex items-center justify-between p-2.5 rounded-xl transition-all"
          :class="route.path === '/wallet' ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40 font-bold' : 'text-yellow-400/90 hover:bg-yellow-500/10'"
        >
          <div class="flex items-center gap-3">
            <Coins class="w-4 h-4 text-yellow-400" />
            <span class="text-xs font-bold text-yellow-300">NX-Wallet & QR</span>
          </div>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-300 font-bold">{{ walletAmount }} Coins</span>
        </router-link>

        <!-- My Watchlist -->
        <router-link 
          to="/watchlist" 
          @click="closeSidebar"
          class="flex items-center justify-between p-2.5 rounded-xl transition-all"
          :class="route.path === '/watchlist' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold' : 'text-gray-300 hover:bg-white/5'"
        >
          <div class="flex items-center gap-3">
            <Bookmark class="w-4 h-4" />
            <span class="text-xs">My Watchlist</span>
          </div>
        </router-link>

        <!-- My Space / Profile -->
        <router-link 
          to="/myspace" 
          @click="closeSidebar"
          class="flex items-center justify-between p-2.5 rounded-xl transition-all"
          :class="route.path === '/myspace' ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 font-bold' : 'text-gray-300 hover:bg-white/5'"
        >
          <div class="flex items-center gap-3">
            <User class="w-4 h-4" />
            <span class="text-xs">My Space & Settings</span>
          </div>
        </router-link>
      </div>

      <!-- ========================================================================= -->
      <!-- 🌐 2. SECOND SECTION: OTHER ECOSYSTEM APPS (AFTER ENTERTAINMENT) -->
      <!-- ========================================================================= -->
      <div class="space-y-2 pt-2 border-t border-white/10">
        <div class="flex items-center justify-between px-1">
          <span class="text-[10px] font-black uppercase tracking-widest text-emerald-400">Other Apps & Services</span>
          <span class="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Ecosystem</span>
        </div>

        <!-- Featured TakeBus Card -->
        <button 
          @click="openTakeBus"
          class="w-full text-left p-3 rounded-2xl bg-gradient-to-br from-emerald-950/70 via-slate-900/90 to-teal-950/60 border border-emerald-500/35 shadow-[0_0_20px_rgba(16,185,129,0.15)] group relative overflow-hidden active:scale-[0.98] transition-all"
        >
          <div class="flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-[0_0_12px_rgba(16,185,129,0.3)] flex-shrink-0 group-hover:scale-105 transition-transform">
              <img src="@/assets/logo/takebus-logo.png" alt="TakeBus" class="w-full h-full object-contain" />
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-xs font-extrabold text-white">TakeBus Ticket Booking</span>
                <ExternalLink class="w-3 h-3 text-emerald-400" />
              </div>
              <p class="text-[10px] text-gray-300 line-clamp-1 mt-0.5">
                Book AC Bus Tickets across 50,000+ routes in India
              </p>
              <div class="mt-2 flex items-center justify-between">
                <span class="text-[9px] font-bold text-emerald-300">{{ takebusLabelUrl }}</span>
                <span class="text-[9px] font-bold text-white bg-emerald-600 px-2 py-0.5 rounded-full">
                  Open ↗
                </span>
              </div>
            </div>
          </div>
        </button>
        
        <!-- Grid of Other Apps -->
        <div class="grid grid-cols-2 gap-2">
          <!-- 1. TakeBus Live Tickets -->
          <button 
            @click="openTakeBus('/my-bookings')"
            class="p-2.5 rounded-xl bg-white/[0.04] hover:bg-teal-600/15 border border-white/10 hover:border-teal-500/30 flex flex-col items-start gap-1 transition-all group text-left cursor-pointer"
          >
            <div class="p-1.5 rounded-lg bg-teal-500/20 text-teal-400 group-hover:scale-110 transition-transform">
              <Ticket class="w-4 h-4" />
            </div>
            <span class="text-xs font-bold text-white group-hover:text-teal-300">My Tickets</span>
            <span class="text-[10px] text-gray-400 leading-tight">Live PNR & Bus Pass</span>
          </button>

          <!-- 2. Highway Food Halts -->
          <button 
            @click="openTakeBus('/food-halts')"
            class="p-2.5 rounded-xl bg-white/[0.04] hover:bg-amber-600/15 border border-white/10 hover:border-amber-500/30 flex flex-col items-start gap-1 transition-all group text-left cursor-pointer"
          >
            <div class="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 group-hover:scale-110 transition-transform">
              <Utensils class="w-4 h-4" />
            </div>
            <span class="text-xs font-bold text-white group-hover:text-amber-300">Food & Halts</span>
            <span class="text-[10px] text-gray-400 leading-tight">Highway Dining</span>
          </button>

          <!-- 3. Niox Ads Portal -->
          <button 
            @click="openEcosystemApp('ads')"
            class="p-2.5 rounded-xl bg-white/[0.04] hover:bg-purple-600/15 border border-white/10 hover:border-purple-500/30 flex flex-col items-start gap-1 transition-all text-left group cursor-pointer"
          >
            <div class="p-1.5 rounded-lg bg-purple-500/20 text-purple-400 group-hover:scale-110 transition-transform">
              <Radio class="w-4 h-4" />
            </div>
            <span class="text-xs font-bold text-white group-hover:text-purple-300">NIOX Ads</span>
            <span class="text-[10px] text-gray-400 leading-tight">Ad Console</span>
          </button>

          <!-- 4. Creator Studio -->
          <button 
            @click="openEcosystemApp('creator')"
            class="p-2.5 rounded-xl bg-white/[0.04] hover:bg-pink-600/15 border border-white/10 hover:border-pink-500/30 flex flex-col items-start gap-1 transition-all text-left group cursor-pointer"
          >
            <div class="p-1.5 rounded-lg bg-pink-500/20 text-pink-400 group-hover:scale-110 transition-transform">
              <Sparkles class="w-4 h-4" />
            </div>
            <span class="text-xs font-bold text-white group-hover:text-pink-300">Creator Studio</span>
            <span class="text-[10px] text-gray-400 leading-tight">Upload & Earn</span>
          </button>
        </div>
      </div>

      <!-- ========================================================================= -->
      <!-- 📱 MOBILE APP SECTIONS: PLATFORM, LEGAL & TRAVEL PROTECTION -->
      <!-- ========================================================================= -->
      <div class="space-y-3 pt-2 border-t border-white/10">
        <!-- Platform -->
        <div class="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
          <div class="px-3.5 py-2 border-b border-white/5 flex items-center justify-between bg-slate-950/60">
            <span class="text-[10px] font-black uppercase tracking-widest text-blue-400">Platform</span>
          </div>
          <div class="divide-y divide-white/5">
            <router-link
              v-for="item in drawerPlatformPages"
              :key="item.slug"
              :to="`/page/${item.slug}`"
              @click="closeSidebar"
              class="flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/5 active:bg-white/10 transition"
            >
              <span class="truncate pr-2">{{ item.title }}</span>
              <ChevronRight class="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </router-link>
            <button
              type="button"
              @click="openTakeBus()"
              class="w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/5 active:bg-white/10 transition text-left"
            >
              <span>TakeBus Travel Portal</span>
              <ExternalLink class="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </button>
            <button
              type="button"
              @click="openTakeBus('/food-halts')"
              class="w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/5 active:bg-white/10 transition text-left"
            >
              <span>Highway Food Halts</span>
              <ExternalLink class="w-3.5 h-3.5 text-amber-400 shrink-0" />
            </button>
          </div>
        </div>

        <!-- Travel Protection -->
        <div class="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
          <div class="px-3.5 py-2 border-b border-white/5 flex items-center justify-between bg-slate-950/60">
            <span class="text-[10px] font-black uppercase tracking-widest text-emerald-400">Travel Protection</span>
          </div>
          <div class="divide-y divide-white/5">
            <router-link
              v-for="item in drawerTravelPolicies"
              :key="item.slug"
              :to="`/page/${item.slug}`"
              @click="closeSidebar"
              class="flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/5 active:bg-white/10 transition"
            >
              <span class="truncate pr-2">{{ item.title }}</span>
              <ChevronRight class="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </router-link>
            <button
              type="button"
              @click="openEcosystemApp('creator')"
              class="w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/5 active:bg-white/10 transition text-left"
            >
              <span>Creator Studio</span>
              <ExternalLink class="w-3.5 h-3.5 text-pink-400 shrink-0" />
            </button>
            <button
              type="button"
              @click="openEcosystemApp('ads')"
              class="w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/5 active:bg-white/10 transition text-left"
            >
              <span>NIOX Ads Portal</span>
              <ExternalLink class="w-3.5 h-3.5 text-purple-400 shrink-0" />
            </button>
          </div>
        </div>

        <!-- Legal & Privacy -->
        <div class="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
          <div class="px-3.5 py-2 border-b border-white/5 flex items-center justify-between bg-slate-950/60">
            <span class="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <ShieldCheck class="w-3.5 h-3.5 text-emerald-400" />
              <span>Legal &amp; Privacy</span>
            </span>
          </div>
          <div class="divide-y divide-white/5">
            <router-link
              v-for="item in drawerLegalPages"
              :key="item.slug"
              :to="`/page/${item.slug}`"
              @click="closeSidebar"
              class="flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/5 active:bg-white/10 transition"
            >
              <span class="truncate pr-2">{{ item.title }}</span>
              <ChevronRight class="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </router-link>
            <router-link
              v-for="item in drawerCustomPages"
              :key="item.slug"
              :to="`/page/${item.slug}`"
              @click="closeSidebar"
              class="flex items-center justify-between px-3.5 py-2.5 text-xs text-slate-200 hover:bg-white/5 active:bg-white/10 transition"
            >
              <span class="truncate pr-2">{{ item.title }}</span>
              <ChevronRight class="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </router-link>
            <router-link
              to="/delete-account"
              @click="closeSidebar"
              class="flex items-center justify-between px-3.5 py-2.5 text-xs text-red-400 hover:bg-red-500/10 active:bg-red-500/15 font-semibold transition"
            >
              <span>Delete Account</span>
              <ChevronRight class="w-3.5 h-3.5 text-red-400/70 shrink-0" />
            </router-link>
          </div>
        </div>
      </div>

      <!-- ========================================================================= -->
      <!-- ⚡ HARDWARE EDGE SYNC STATUS -->
      <!-- ========================================================================= -->
      <div class="p-3 rounded-xl bg-slate-950/80 border border-white/5 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Zero-Data Edge Mode</span>
          <button 
            @click="openTravelWifiModal" 
            class="text-[10px] font-extrabold text-blue-400 hover:underline flex items-center gap-1"
          >
            <span>Connect Free Wi-Fi</span>
            <Wifi class="w-3 h-3" :class="isProbing ? 'animate-spin' : ''" />
          </button>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 rounded-full" :class="connectionState.isEdgeReachable ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,1)]' : 'bg-blue-400'"></div>
          <span class="text-xs font-semibold text-gray-200">{{ connectionState.badge }}</span>
        </div>
      </div>

    </div>

    <!-- Drawer Footer / Sign Out -->
    <div class="p-4 border-t border-white/10 bg-slate-950/80">
      <button 
        v-if="isAuthenticated"
        @click="handleAuthAction"
        class="w-full py-2 px-3 rounded-xl bg-red-600/15 hover:bg-red-600/25 border border-red-500/30 text-red-400 font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-98"
      >
        <LogOut class="w-4 h-4" />
        <span>Sign Out Account</span>
      </button>

      <div class="text-center mt-2">
        <p class="text-[10px] text-gray-500 font-medium">© 2026 Nioxon Technology Private Limited</p>
      </div>
    </div>
  </div>

  <!-- ========================================================================= -->
  <!-- 3. DESKTOP SIDE NAVIGATION BAR -->
  <!-- ========================================================================= -->
  <aside class="hidden md:flex flex-col fixed left-0 top-0 h-screen w-[80px] hover:w-[270px] bg-gradient-to-r from-[#090a0f] via-[#090a0f]/95 to-transparent hover:bg-[#0c0e14] hover:backdrop-blur-2xl z-50 transition-all duration-500 group py-7 overflow-hidden hover:shadow-[15px_0_40px_rgba(0,0,0,0.8)] border-r border-white/5">
    <!-- Logo -->
    <router-link to="/" class="mb-6 px-6 flex items-center w-full transition-all">
      <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="w-8 h-8 flex-shrink-0 object-contain" />
      <img src="@/assets/logo/logo-text.png" alt="NIOX Play" class="h-5.5 object-contain opacity-0 group-hover:opacity-100 transition-all duration-300 ml-3.5 flex-shrink-0" />
    </router-link>

    <!-- Nav Links -->
    <nav class="flex flex-col space-y-1.5 w-full px-3 flex-grow overflow-y-auto custom-scrollbar">
      <!-- 🔍 Search (ON TOP) -->
      <router-link to="/search" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path === '/search' ? 'text-white bg-blue-600/20 border border-blue-500/30 shadow-[0_0_15px_rgba(59,130,246,0.3)]' : 'text-blue-400/90 hover:text-blue-300 hover:bg-blue-600/10'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Search class="w-5 h-5 text-blue-400 group-hover/link:scale-110 transition-transform" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 text-blue-300">Search</span>
      </router-link>

      <!-- 1. Home -->
      <router-link to="/" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path === '/' ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Home class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">Home</span>
      </router-link>

      <!-- 2. Movies -->
      <router-link to="/movies" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path.startsWith('/movies') || route.path.startsWith('/watch-movie') ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Film class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">Movies</span>
      </router-link>

      <!-- 3. Web Series -->
      <router-link to="/series" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path.startsWith('/series') || route.path.startsWith('/shows') ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Tv class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">Web Series</span>
      </router-link>

      <!-- 4. Masala Shorts -->
      <router-link to="/masala" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path.startsWith('/masala') ? 'text-orange-400 bg-orange-600/20 border border-orange-500/30 shadow-[0_0_15px_rgba(249,115,22,0.3)]' : 'text-orange-400/80 hover:text-orange-400 hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Flame class="w-5 h-5 text-orange-400" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 text-orange-400">Masala Shorts 🔥</span>
      </router-link>

      <!-- 5. NX-Wallet -->
      <router-link to="/wallet" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path === '/wallet' ? 'text-yellow-300 bg-yellow-500/20 border border-yellow-500/30 shadow-[0_0_15px_rgba(234,179,8,0.2)]' : 'text-yellow-400/80 hover:text-yellow-300 hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Coins class="w-5 h-5 text-yellow-400" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 text-yellow-300">NX-Wallet</span>
      </router-link>

      <!-- 6. 🚌 TakeBus Ticket Booking -->
      <button 
        @click="openTakeBus()"
        class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link text-emerald-400 hover:text-emerald-200 bg-emerald-950/30 hover:bg-emerald-600/20 border border-emerald-500/25 text-left cursor-pointer"
      >
        <div class="w-8 h-8 rounded-lg bg-white p-1 flex justify-center items-center flex-shrink-0 shadow-[0_0_10px_rgba(16,185,129,0.3)] group-hover/link:scale-105 transition-transform">
          <img src="@/assets/logo/takebus-logo.png" alt="TakeBus" class="w-full h-full object-contain" />
        </div>
        <div class="opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 flex items-center justify-between flex-1">
          <span class="font-extrabold text-[14px] text-emerald-300">TakeBus.in</span>
          <ExternalLink class="w-3.5 h-3.5 text-emerald-400 mr-2" />
        </div>
      </button>

      <!-- 7. Food Halts (via TakeBus) -->
      <button 
        @click="openTakeBus('/food-halts')"
        class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link text-amber-400/80 hover:text-amber-300 hover:bg-white/5 text-left cursor-pointer"
      >
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Utensils class="w-5 h-5 text-amber-400" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 text-amber-300">Food Halts</span>
      </button>

      <!-- 8. NIOX Ads -->
      <button 
        @click="openEcosystemApp('ads')"
        class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link text-purple-400 hover:text-purple-200 bg-purple-950/20 hover:bg-purple-600/20 border border-purple-500/25 text-left cursor-pointer"
      >
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Radio class="w-5 h-5 text-purple-400" /></div>
        <div class="opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 flex items-center justify-between flex-1">
          <span class="font-extrabold text-[14px] text-purple-300">NIOX Ads</span>
          <ExternalLink class="w-3.5 h-3.5 text-purple-400 mr-2" />
        </div>
      </button>

      <!-- 8b. Bus Wi-Fi QR Scanner -->
      <button
        @click="openTravelWifiModal"
        class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link text-cyan-400/90 hover:text-cyan-200 hover:bg-white/5 text-left cursor-pointer"
        title="Scan Bus EAP Wi-Fi QR"
      >
        <div class="w-8 flex justify-center items-center flex-shrink-0"><QrCode class="w-5 h-5 text-cyan-400" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 text-cyan-300">Bus Wi-Fi QR</span>
      </button>

      <!-- 9. MySpace -->
      <router-link to="/myspace" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path === '/myspace' ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><User class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">My Space</span>
      </router-link>
    </nav>

    <!-- Bottom: User Profile Link & Logout Option with Lock Icon on Desktop -->
    <div class="mt-auto px-3 w-full pb-2 space-y-1 border-t border-white/5 pt-3">
      <!-- Profile Link with Avatar or Circular User SVG Icon fallback -->
      <router-link 
        v-if="isAuthenticated" 
        to="/myspace" 
        class="flex items-center w-full p-2.5 rounded-xl transition-all duration-300 relative group/link" 
        :class="route.path === '/myspace' ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'"
        title="My Space Profile"
      >
        <div class="w-8 flex justify-center items-center flex-shrink-0">
          <img 
            v-if="user?.user_image || user?.image || user?.avatar" 
            :src="user.user_image || user.image || user.avatar" 
            alt="Profile" 
            class="w-7 h-7 rounded-full border-2 border-blue-500/50 object-cover shadow-sm" 
            @error="e => e.target.style.display = 'none'"
          />
          <div 
            v-else 
            class="w-7 h-7 rounded-full border border-blue-500/50 bg-blue-600/20 text-blue-400 flex items-center justify-center shadow-inner"
          >
            <User class="w-4 h-4" />
          </div>
        </div>
        <span class="font-bold text-[13px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 truncate text-gray-200">
          {{ user?.name || 'My Space' }}
        </span>
      </router-link>

      <!-- Logout / Login Option with Lock Icon -->
      <button 
        @click="handleAuthAction" 
        class="flex items-center w-full p-2.5 rounded-xl transition-all duration-300 relative group/link text-gray-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
        :title="isAuthenticated ? 'Logout' : 'Sign In'"
      >
        <div class="w-8 flex justify-center items-center flex-shrink-0">
          <Lock v-if="isAuthenticated" class="w-5 h-5 text-gray-400 group-hover/link:text-red-400 transition-colors" />
          <LogIn v-else class="w-5 h-5 text-gray-400 group-hover/link:text-blue-400 transition-colors" />
        </div>
        <span class="font-bold text-[13px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">
          {{ isAuthenticated ? 'Logout' : 'Sign In' }}
        </span>
      </button>
    </div>
  </aside>

  <!-- ========================================================================= -->
  <!-- 4. MOBILE FLOATING BOTTOM DOCK (Home, Movies, Masala (Center), Series, More) -->
  <!-- ========================================================================= -->
  <nav 
    class="md:hidden fixed left-3 right-3 bg-slate-950/90 backdrop-blur-2xl border border-white/10 rounded-3xl z-40 flex justify-between items-center h-16 px-2.5 shadow-[0_10px_40px_rgba(0,0,0,0.85)]"
    :style="{ bottom: 'max(12px, calc(6px + env(safe-area-inset-bottom, 0px)))' }"
  >
    <!-- 1. Home -->
    <router-link to="/" class="flex flex-col items-center justify-center flex-1 h-full transition-colors relative group" :class="route.path === '/' ? 'text-blue-400' : 'text-gray-400 hover:text-gray-200'">
      <div class="absolute -top-1 w-6 h-1 bg-blue-500 rounded-b-full shadow-[0_0_10px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path === '/' ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <Home class="w-5 h-5 transition-transform group-hover:scale-110" />
      <span class="text-[9px] font-extrabold tracking-wider uppercase mt-1">Home</span>
    </router-link>

    <!-- 2. Movies -->
    <router-link to="/movies" class="flex flex-col items-center justify-center flex-1 h-full transition-colors relative group" :class="route.path.startsWith('/movies') || route.path.startsWith('/watch-movie') ? 'text-blue-400' : 'text-gray-400 hover:text-gray-200'">
      <div class="absolute -top-1 w-6 h-1 bg-blue-500 rounded-b-full shadow-[0_0_10px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path.startsWith('/movies') ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <Film class="w-5 h-5 transition-transform group-hover:scale-110" />
      <span class="text-[9px] font-extrabold tracking-wider uppercase mt-1">Movies</span>
    </router-link>

    <!-- 3. Masala Shorts (Center Elevated Neon Glowing Button) -->
    <div class="relative -top-4 flex justify-center items-center flex-1">
      <router-link to="/masala" class="relative group flex flex-col items-center justify-center outline-none">
        <div class="absolute inset-0 bg-gradient-to-r from-orange-600 to-red-600 rounded-full blur-md opacity-70 transition-opacity animate-pulse" :class="route.path.startsWith('/masala') ? 'opacity-100 scale-110' : 'opacity-70 group-hover:opacity-100'"></div>
        <div class="relative flex items-center justify-center w-12 h-12 bg-gradient-to-br from-orange-500 to-red-600 rounded-full shadow-[0_8px_20px_rgba(249,115,22,0.5)] border-2 border-slate-950 transform transition-all duration-300 group-hover:scale-105 group-active:scale-95" :class="route.path.startsWith('/masala') ? 'scale-105 border-orange-400' : ''">
          <Flame class="w-6 h-6 text-white drop-shadow-md" />
        </div>
      </router-link>
    </div>

    <!-- 4. Series (Web Series) -->
    <router-link to="/series" class="flex flex-col items-center justify-center flex-1 h-full transition-colors relative group" :class="route.path.startsWith('/series') || route.path.startsWith('/shows') ? 'text-blue-400' : 'text-gray-400 hover:text-gray-200'">
      <div class="absolute -top-1 w-6 h-1 bg-blue-500 rounded-b-full shadow-[0_0_10px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path.startsWith('/series') ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <Tv class="w-5 h-5 transition-transform group-hover:scale-110" />
      <span class="text-[9px] font-extrabold tracking-wider uppercase mt-1">Series</span>
    </router-link>

    <!-- 5. More (Ecosystem Super Apps Drawer Trigger) -->
    <button 
      @click="toggleSidebar"
      class="flex flex-col items-center justify-center flex-1 h-full transition-colors relative group text-gray-400 hover:text-blue-400"
      :class="isSidebarOpen ? 'text-blue-400' : ''"
    >
      <Layers class="w-5 h-5 transition-transform group-hover:scale-110" />
      <span class="text-[9px] font-extrabold tracking-wider uppercase mt-1">More</span>
    </button>
  </nav>
</template>

<style scoped>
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
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.25);
}

@keyframes spinSlow {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.animate-spin-slow {
  animation: spinSlow 8s linear infinite;
}
</style>