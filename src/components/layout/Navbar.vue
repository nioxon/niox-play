<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/store/useAuth'

const isScrolled = ref(false)
const route = useRoute()
const router = useRouter()
const { isAuthenticated, logout, user } = useAuth()

const handleScroll = () => {
  isScrolled.value = window.scrollY > 50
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
  <!-- Mobile Top Bar -->
  <header :class="['md:hidden fixed top-0 w-full z-50 transition-all duration-300 px-4 py-3 flex items-center justify-between', isScrolled ? 'bg-[#090a0f]/90 backdrop-blur-xl shadow-lg border-b border-white/5' : 'bg-gradient-to-b from-[#090a0f] to-transparent']">
    <router-link to="/" class="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-blue-600 tracking-wider"><img src="@/assets/logo/logo-full.png" /></router-link>
    <button @click="handleAuthAction" class="bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-[0_0_10px_rgba(37,99,235,0.4)] text-[10px] font-bold px-3 py-1.5 rounded-full uppercase tracking-wider transition-all hover:scale-105">
      {{ isAuthenticated ? 'Sign Out' : 'Sign In' }}
    </button>
  </header>

  <!-- Desktop Side Navigation -->
  <aside class="hidden md:flex flex-col fixed left-0 top-0 h-screen w-[80px] hover:w-[260px] bg-gradient-to-r from-[#090a0f] via-[#090a0f]/95 to-transparent hover:bg-[#0f1014] hover:backdrop-blur-2xl z-50 transition-all duration-500 group py-8 overflow-hidden hover:shadow-[10px_0_30px_-10px_rgba(0,0,0,0.5)]">
    <!-- Logo -->
    <router-link to="/" class="mb-10 px-6 flex items-center w-full transition-all">
      <span class="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-b from-blue-400 to-blue-600 drop-shadow-[0_0_8px_rgba(59,130,246,0.5)] flex-shrink-0 w-8 text-center"><img src="@/assets/logo/logo-icon.png" /></span>
      <span class="opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4 font-black tracking-wider text-white text-xl"><img src="@/assets/logo/logo-text.png" /></span>
    </router-link>
    

   

    <!-- Nav Links -->
    <nav class="flex flex-col space-y-1 w-full mt-2 px-3 flex-grow">
      <!-- Watchlist -->
      <router-link to="/watchlist" class="flex items-center w-full p-3 rounded-lg transition-all duration-300 relative group/link" :class="route.path === '/watchlist' ? 'text-white bg-white/10' : 'text-gray-400 hover:text-white group-hover:hover:bg-white/5'">
        <div class="absolute -left-3 w-1 h-8 bg-white rounded-r-full shadow-[0_0_10px_rgba(255,255,255,0.8)] transition-opacity" :class="route.path === '/watchlist' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'"></div>
        <div class="w-8 flex justify-center items-center flex-shrink-0"><svg class="w-6 h-6 flex-shrink-0 transition-transform" :class="route.path === '/watchlist' ? 'scale-110 drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]' : 'group-hover/link:scale-110'" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"></path></svg></div>
        <span class="font-bold text-[15px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4">Watchlist</span>
      </router-link>
      <!-- Search -->
    <router-link to="/search" class="flex items-center w-full p-3 rounded-lg transition-all duration-300 relative group/link" :class="route.path === '/search' ? 'text-white bg-white/10' : 'text-gray-400 hover:text-white group-hover:hover:bg-white/5'">
        <div class="absolute -left-3 w-1 h-8 bg-white rounded-r-full shadow-[0_0_10px_rgba(255,255,255,0.8)] transition-opacity" :class="route.path === '/search' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'"></div>
        <div class="w-8 flex justify-center items-center flex-shrink-0">
          <svg class="w-6 h-6 flex-shrink-0 transition-transform group-hover/link:scale-110 group-active:animate-jiggle" :class="route.path === '/search' ? 'scale-110 drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 11a4 4 0 100-8 4 4 0 000 8zm0 0l5 5L20 20"></path>
            <path fill="currentColor" fill-opacity="0.3" stroke="none" d="M11 11a4 4 0 100-8 4 4 0 000 8z"></path>
          </svg>
        </div>
        <span class="font-bold text-[15px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4">Search</span>
      </router-link>
      <!-- Home -->
    <router-link to="/" class="flex items-center w-full p-3 rounded-lg transition-all duration-300 relative group/link" :class="route.path === '/' ? 'text-white bg-white/10' : 'text-gray-400 hover:text-white group-hover:hover:bg-white/5'">
        <div class="absolute -left-3 w-1 h-8 bg-white rounded-r-full shadow-[0_0_10px_rgba(255,255,255,0.8)] transition-opacity" :class="route.path === '/' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'"></div>
        <div class="w-8 flex justify-center items-center flex-shrink-0">
          <svg class="w-6 h-6 flex-shrink-0 transition-transform group-hover/link:scale-110 group-active:animate-jiggle" :class="route.path === '/' ? 'scale-110 drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 10L12 3l8 7v9a2 2 0 01-2 2H6a2 2 0 01-2-2v-9z"></path>
            <path fill="currentColor" fill-opacity="0.3" stroke="none" d="M9 21V12h6v9z"></path>
          </svg>
        </div>
        <span class="font-bold text-[15px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4">Home</span>
      </router-link>
      <!-- TV -->
      <router-link to="/series" class="flex items-center w-full p-3 rounded-lg transition-all duration-300 relative group/link" :class="route.path === '/series' || route.path.includes('/shows') || route.path.includes('/watch-show') ? 'text-white bg-white/10' : 'text-gray-400 hover:text-white group-hover:hover:bg-white/5'">
        <div class="absolute -left-3 w-1 h-8 bg-white rounded-r-full shadow-[0_0_10px_rgba(255,255,255,0.8)] transition-opacity" :class="route.path === '/series' || route.path.includes('/shows') || route.path.includes('/watch-show') ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'"></div>
        <div class="w-8 flex justify-center items-center flex-shrink-0"><svg class="w-6 h-6 flex-shrink-0 transition-transform" :class="route.path === '/series' || route.path.includes('/shows') || route.path.includes('/watch-show') ? 'scale-110 drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]' : 'group-hover/link:scale-110'" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg></div>
        <span class="font-bold text-[15px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4">Series</span>
      </router-link>
      <!-- Movies -->
      <router-link to="/movies" class="flex items-center w-full p-3 rounded-lg transition-all duration-300 relative group/link" :class="route.path === '/movies' || route.path.includes('/details') || route.path.includes('/watch') && !route.path.includes('/watch-show') ? 'text-white bg-white/10' : 'text-gray-400 hover:text-white group-hover:hover:bg-white/5'">
        <div class="absolute -left-3 w-1 h-8 bg-white rounded-r-full shadow-[0_0_10px_rgba(255,255,255,0.8)] transition-opacity" :class="route.path === '/movies' || route.path.includes('/details') || route.path.includes('/watch') && !route.path.includes('/watch-show') ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'"></div>
        <div class="w-8 flex justify-center items-center flex-shrink-0"><svg class="w-6 h-6 flex-shrink-0 transition-transform" :class="route.path === '/movies' || route.path.includes('/details') || route.path.includes('/watch') && !route.path.includes('/watch-show') ? 'scale-110 drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]' : 'group-hover/link:scale-110'" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z"></path></svg></div>
        <span class="font-bold text-[15px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4">Movies</span>
      </router-link>
  
      <!-- Masala / Shorts Tab -->
      <router-link to="/masala" class="flex items-center w-full p-3 rounded-lg transition-all duration-300 relative group/link" :class="route.path === '/masala' ? 'text-orange-300 bg-white/10' : 'text-orange-400 hover:text-orange-300 group-hover:hover:bg-white/5'">
        <div class="absolute -left-3 w-1 h-8 bg-orange-500 rounded-r-full shadow-[0_0_10px_rgba(249,115,22,0.8)] transition-opacity" :class="route.path === '/masala' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'"></div>
        <div class="w-8 flex justify-center items-center flex-shrink-0"><svg class="w-6 h-6 flex-shrink-0 transition-transform" :class="route.path === '/masala' ? 'scale-110 drop-shadow-[0_0_8px_rgba(251,146,60,0.8)]' : 'drop-shadow-[0_0_8px_rgba(251,146,60,0.6)] group-hover/link:scale-110'" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z"></path></svg></div>
        <span class="font-bold text-[15px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4 drop-shadow-[0_0_8px_rgba(251,146,60,0.6)]">Masala</span>
      </router-link>
    </nav>

    <!-- Profile Avatar -->
    <div class="mt-auto px-3 w-full pb-4">
      <button @click="handleAuthAction" class="flex items-center w-full p-3 rounded-lg transition-all duration-300 relative group/link" :class="(route.path === '/login' || route.path === '/signup') && !isAuthenticated ? 'text-white bg-white/10' : 'text-gray-400 hover:text-white group-hover:hover:bg-white/5'">
        <div class="w-8 flex justify-center items-center flex-shrink-0">
          <img :src="user?.user_image || 'https://i.pravatar.cc/100?img=11'" alt="Profile" class="w-7 h-7 rounded-full border transition-colors" :class="(route.path === '/login' && !isAuthenticated) ? 'border-white' : 'border-gray-600 group-hover/link:border-white'" />
        </div>
        <span class="font-bold text-[15px] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap ml-4">{{ isAuthenticated ? 'Sign Out' : 'Sign In' }}</span>
      </button>
    </div>
  </aside>

  <!-- Bottom Navigation (Mobile Only) -->
  <nav class="md:hidden fixed bottom-0 w-full bg-[#090a0f]/90 backdrop-blur-3xl border-t border-white/10 z-50 flex justify-between items-center h-16 px-4 pb-safe shadow-[0_-10px_40px_rgba(0,0,0,0.8)]">
    <router-link to="/" class="flex flex-col items-center justify-center w-16 h-full transition-colors relative group" :class="route.path === '/' ? 'text-blue-500' : 'text-gray-500 hover:text-gray-300'">
      <div class="absolute top-0 w-8 h-1 bg-blue-500 rounded-b-full shadow-[0_0_15px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path === '/' ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <svg class="w-6 h-6 transition-transform group-hover:scale-110 group-active:scale-95 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 10L12 3l8 7v9a2 2 0 01-2 2H6a2 2 0 01-2-2v-9z"></path>
        <path fill="currentColor" fill-opacity="0.3" stroke="none" d="M9 21V12h6v9z"></path>
      </svg>
      <span class="text-[9px] font-bold tracking-wider uppercase mt-1">Home</span>
    </router-link>
    
    <router-link to="/movies" class="flex flex-col items-center justify-center w-16 h-full transition-colors relative group" :class="route.path === '/movies' || route.path.includes('/movie/details') || route.path.includes('/watch-movie') ? 'text-blue-500' : 'text-gray-500 hover:text-gray-300'">
      <div class="absolute top-0 w-8 h-1 bg-blue-500 rounded-b-full shadow-[0_0_15px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path === '/movies' || route.path.includes('/movie/details') || route.path.includes('/watch-movie') ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <svg class="w-6 h-6 transition-transform group-hover:scale-110 group-active:scale-95 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <rect x="2" y="4" width="20" height="16" rx="2.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></rect>
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 4v16M17 4v16"></path>
        <path fill="currentColor" fill-opacity="0.3" stroke="none" d="M10 9.5l4.5 2.5L10 15.5v-6z"></path>
      </svg>
      <span class="text-[9px] font-bold tracking-wider uppercase mt-1">Movies</span>
    </router-link>
    
    <!-- Focused Masala Center Button -->
    <div class="relative -top-5 flex justify-center items-center w-16">
      <router-link to="/masala" class="relative group flex flex-col items-center justify-center outline-none">
        <div class="absolute inset-0 bg-gradient-to-r from-orange-600 to-red-500 rounded-full blur-lg opacity-60 transition-opacity duration-500 animate-pulse" :class="route.path === '/masala' ? 'opacity-100 scale-110' : 'opacity-60 group-hover:opacity-100'"></div>
        <div class="relative flex items-center justify-center w-14 h-14 bg-gradient-to-br from-orange-500 to-red-600 rounded-full shadow-[0_10px_25px_rgba(249,115,22,0.5)] border-[3px] border-[#090a0f] transform transition-all duration-300 group-hover:scale-105 group-active:scale-95" :class="route.path === '/masala' ? 'scale-105 border-orange-400/50' : ''">
          <svg class="w-7 h-7 text-white drop-shadow-md" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z"></path>
            <path fill="currentColor" fill-opacity="0.4" stroke="none" d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z"></path>
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 18v.01" opacity="0.8"></path>
          </svg>
        </div>
      </router-link>
    </div>

    <router-link to="/series" class="flex flex-col items-center justify-center w-16 h-full transition-colors relative group" :class="route.path === '/series' || route.path.includes('/shows') || route.path.includes('/watch-show') ? 'text-blue-500' : 'text-gray-500 hover:text-gray-300'">
      <div class="absolute top-0 w-8 h-1 bg-blue-500 rounded-b-full shadow-[0_0_15px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path === '/series' || route.path.includes('/shows') || route.path.includes('/watch-show') ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <svg class="w-6 h-6 transition-transform group-hover:scale-110 group-active:scale-95 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <rect x="2" y="6" width="20" height="14" rx="2.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></rect>
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 3l-4 3-4-3"></path>
        <path fill="currentColor" fill-opacity="0.3" stroke="none" d="M10 10l5 3-5 3v-6z"></path>
      </svg>
      <span class="text-[9px] font-bold tracking-wider uppercase mt-1">Series</span>
    </router-link>
    
    <router-link to="/watchlist" class="flex flex-col items-center justify-center w-16 h-full transition-colors relative group" :class="route.path === '/watchlist' ? 'text-blue-500' : 'text-gray-500 hover:text-gray-300'">
      <div class="absolute top-0 w-8 h-1 bg-blue-500 rounded-b-full shadow-[0_0_15px_rgba(59,130,246,1)] transition-all duration-300" :class="route.path === '/watchlist' ? 'opacity-100 scale-100' : 'opacity-0 scale-0'"></div>
      <svg class="w-6 h-6 transition-transform group-hover:scale-110 group-active:scale-95 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"></path>
      </svg>
      <span class="text-[9px] font-bold tracking-wider uppercase mt-1">Watchlist</span>
    </router-link>
  </nav>
</template>