<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/store/useAuth'
import { connectionState, checkEdgeConnectivity } from '@/store/api'
import { 
  Home, Film, Tv, Flame, Bus, User, Search, 
  Wifi, Cloud, Ticket, Coffee, Sparkles, LogOut, LogIn 
} from 'lucide-vue-next'

const isScrolled = ref(false)
const route = useRoute()
const router = useRouter()
const { isAuthenticated, logout, user } = useAuth()
const isProbing = ref(false)

const handleScroll = () => {
  isScrolled.value = window.scrollY > 30
}

const triggerProbe = async () => {
  isProbing.value = true
  await checkEdgeConnectivity()
  setTimeout(() => {
    isProbing.value = false
  }, 800)
}

const handleAuthAction = () => {
  if (isAuthenticated.value) {
    logout()
    router.push('/login')
  } else {
    router.push('/login')
  }
}

onMounted(() => {
  window.addEventListener('scroll', handleScroll)
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <!-- Mobile Top Navigation Header -->
  <header :class="['md:hidden fixed top-0 w-full z-50 transition-all duration-300 px-4 py-2.5 flex items-center justify-between', isScrolled ? 'bg-[#090a0f]/95 backdrop-blur-2xl shadow-xl border-b border-white/10' : 'bg-gradient-to-b from-[#090a0f] via-[#090a0f]/80 to-transparent']">
    <router-link to="/" class="flex items-center gap-2">
      <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="w-8 h-8 drop-shadow-[0_0_10px_rgba(59,130,246,0.6)]" />
      <span class="font-black text-white text-base tracking-wider bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">NIOX PLAY</span>
    </router-link>

    <div class="flex items-center gap-2">
      <!-- Connectivity Edge Badge -->
      <button 
        @click="triggerProbe" 
        :class="[
          'px-2.5 py-1 rounded-full text-[10px] font-extrabold flex items-center gap-1.5 border transition-all',
          connectionState.isLocalBus 
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.3)] animate-pulse' 
            : 'bg-blue-600/20 text-blue-300 border-blue-500/30'
        ]"
      >
        <Wifi v-if="connectionState.isLocalBus" class="w-3 h-3 text-emerald-400" />
        <Cloud v-else class="w-3 h-3 text-blue-400" />
        <span>{{ connectionState.isLocalBus ? 'Bus Wi-Fi (0-Data)' : 'Cloud' }}</span>
      </button>

      <!-- Search Button -->
      <router-link to="/search" class="p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300">
        <Search class="w-4 h-4" />
      </router-link>

      <!-- Sign in / Profile -->
      <button @click="handleAuthAction" class="p-1 rounded-full border border-white/20 bg-slate-900 overflow-hidden">
        <img :src="user?.user_image || 'https://i.pravatar.cc/100?img=11'" alt="Profile" class="w-6 h-6 rounded-full" />
      </button>
    </div>
  </header>

  <!-- Desktop Side Navigation -->
  <aside class="hidden md:flex flex-col fixed left-0 top-0 h-screen w-[80px] hover:w-[260px] bg-gradient-to-r from-[#090a0f] via-[#090a0f]/95 to-transparent hover:bg-[#0f1014] hover:backdrop-blur-2xl z-50 transition-all duration-500 group py-8 overflow-hidden hover:shadow-[10px_0_30px_-10px_rgba(0,0,0,0.5)] border-r border-white/5">
    <!-- Logo -->
    <router-link to="/" class="mb-8 px-6 flex items-center w-full transition-all">
      <img src="@/assets/logo/logo-icon.png" class="w-8 h-8 flex-shrink-0 drop-shadow-[0_0_10px_rgba(59,130,246,0.5)]" />
      <span class="opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4 font-black tracking-wider text-white text-lg">NIOX PLAY</span>
    </router-link>

    <!-- Nav Links -->
    <nav class="flex flex-col space-y-1.5 w-full px-3 flex-grow">
      <!-- Home -->
      <router-link to="/" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path === '/' ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Home class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">Home</span>
      </router-link>

      <!-- Movies -->
      <router-link to="/movies" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path.startsWith('/movies') || route.path.startsWith('/watch-movie') ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Film class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">Movies</span>
      </router-link>

      <!-- Series -->
      <router-link to="/series" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path.startsWith('/series') || route.path.startsWith('/shows') ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Tv class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">Web Series</span>
      </router-link>

      <!-- Masala Shorts -->
      <router-link to="/masala" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path.startsWith('/masala') ? 'text-orange-400 bg-orange-600/20 border border-orange-500/30 shadow-[0_0_15px_rgba(249,115,22,0.3)]' : 'text-orange-400/80 hover:text-orange-400 hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Flame class="w-5 h-5 text-orange-400" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 text-orange-400">Masala Shorts</span>
      </router-link>

      <!-- TakeBus Travel -->
      <router-link to="/travel" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path.startsWith('/travel') ? 'text-emerald-400 bg-emerald-600/20 border border-emerald-500/30' : 'text-emerald-400/80 hover:text-emerald-300 hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Bus class="w-5 h-5 text-emerald-400" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3 text-emerald-300">TakeBus Travel</span>
      </router-link>

      <!-- Search -->
      <router-link to="/search" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path === '/search' ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><Search class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">Search</span>
      </router-link>

      <!-- MySpace -->
      <router-link to="/myspace" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link" :class="route.path === '/myspace' ? 'text-white bg-blue-600/20 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0"><User class="w-5 h-5" /></div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">My Space</span>
      </router-link>
    </nav>

    <!-- Profile Avatar / Sign Out -->
    <div class="mt-auto px-3 w-full pb-4">
      <button @click="handleAuthAction" class="flex items-center w-full p-3 rounded-xl transition-all duration-300 relative group/link text-gray-400 hover:text-white hover:bg-white/5">
        <div class="w-8 flex justify-center items-center flex-shrink-0">
          <img :src="user?.user_image || 'https://i.pravatar.cc/100?img=11'" alt="Profile" class="w-7 h-7 rounded-full border border-gray-600 group-hover/link:border-white" />
        </div>
        <span class="font-bold text-[14px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-3">
          {{ isAuthenticated ? 'Sign Out' : 'Sign In' }}
        </span>
      </button>
    </div>
  </aside>

  <!-- Mobile Floating Glassmorphism Bottom Dock (5 Tabs) -->
  <nav class="md:hidden fixed bottom-3 left-3 right-3 bg-slate-950/85 backdrop-blur-2xl border border-white/10 rounded-3xl z-50 flex justify-between items-center h-16 px-3 shadow-[0_10px_35px_rgba(0,0,0,0.8)] pb-[env(safe-area-inset-bottom)]">
    <!-- 1. Home -->
    <router-link to="/" class="flex flex-col items-center justify-center flex-1 h-full transition-colors relative group" :class="route.path === '/' ? 'text-blue-400' : 'text-gray-400 hover:text-gray-200'">
      <div class="absolute -top-1 w-6 h-1 bg-blue-500 rounded-b-full shadow-[0_0_10px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path === '/' ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <Home class="w-5 h-5 transition-transform group-hover:scale-110" />
      <span class="text-[9px] font-extrabold tracking-wider uppercase mt-1">Home</span>
    </router-link>

    <!-- 2. Movies & Shows -->
    <router-link to="/movies" class="flex flex-col items-center justify-center flex-1 h-full transition-colors relative group" :class="route.path.startsWith('/movies') || route.path.startsWith('/series') || route.path.startsWith('/watch') ? 'text-blue-400' : 'text-gray-400 hover:text-gray-200'">
      <div class="absolute -top-1 w-6 h-1 bg-blue-500 rounded-b-full shadow-[0_0_10px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path.startsWith('/movies') || route.path.startsWith('/series') ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <Film class="w-5 h-5 transition-transform group-hover:scale-110" />
      <span class="text-[9px] font-extrabold tracking-wider uppercase mt-1">OTT</span>
    </router-link>

    <!-- 3. Masala Shorts (Center Elevated Neon Button) -->
    <div class="relative -top-4 flex justify-center items-center flex-1">
      <router-link to="/masala" class="relative group flex flex-col items-center justify-center outline-none">
        <div class="absolute inset-0 bg-gradient-to-r from-orange-600 to-red-600 rounded-full blur-md opacity-70 transition-opacity animate-pulse" :class="route.path.startsWith('/masala') ? 'opacity-100 scale-110' : 'opacity-70 group-hover:opacity-100'"></div>
        <div class="relative flex items-center justify-center w-12 h-12 bg-gradient-to-br from-orange-500 to-red-600 rounded-full shadow-[0_8px_20px_rgba(249,115,22,0.5)] border-2 border-slate-950 transform transition-all duration-300 group-hover:scale-105 group-active:scale-95" :class="route.path.startsWith('/masala') ? 'scale-105 border-orange-400' : ''">
          <Flame class="w-6 h-6 text-white drop-shadow-md" />
        </div>
      </router-link>
    </div>

    <!-- 4. TakeBus Travel & GPS -->
    <router-link to="/travel" class="flex flex-col items-center justify-center flex-1 h-full transition-colors relative group" :class="route.path.startsWith('/travel') ? 'text-emerald-400' : 'text-gray-400 hover:text-gray-200'">
      <div class="absolute -top-1 w-6 h-1 bg-emerald-500 rounded-b-full shadow-[0_0_10px_rgba(16,185,129,1)] transition-all duration-300" :class="route.path.startsWith('/travel') ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <Bus class="w-5 h-5 transition-transform group-hover:scale-110" />
      <span class="text-[9px] font-extrabold tracking-wider uppercase mt-1 text-emerald-400">Travel</span>
    </router-link>

    <!-- 5. MySpace -->
    <router-link to="/myspace" class="flex flex-col items-center justify-center flex-1 h-full transition-colors relative group" :class="route.path === '/myspace' ? 'text-blue-400' : 'text-gray-400 hover:text-gray-200'">
      <div class="absolute -top-1 w-6 h-1 bg-blue-500 rounded-b-full shadow-[0_0_10px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path === '/myspace' ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <User class="w-5 h-5 transition-transform group-hover:scale-110" />
      <span class="text-[9px] font-extrabold tracking-wider uppercase mt-1">MySpace</span>
    </router-link>
  </nav>
</template>