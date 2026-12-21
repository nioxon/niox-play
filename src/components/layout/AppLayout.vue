<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Navbar from '@/components/layout/Navbar.vue'
import Footer from '@/components/layout/Footer.vue'
import Toast from '@/components/ui/Toast.vue'
import TravelWifiModal from '@/components/modals/TravelWifiModal.vue'

const route = useRoute()

const hideNavbar = computed(() => {
  return route.path.startsWith('/watch-') || route.path.startsWith('/masala-show') || route.path === '/login' || route.path === '/signup'
})
</script>

<template>
  <!-- Main Wrapper with Cinematic Dark Theme -->
  <div class="bg-[#090a0f] min-h-screen text-white font-sans overflow-x-hidden selection:bg-blue-500 selection:text-white relative" :class="hideNavbar ? 'pb-0' : 'pb-20 md:pb-0 md:pl-[80px]'">
    
    <!-- Global Ambient Background -->
    <div class="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#161a24] via-[#090a0f] to-[#090a0f]">
      <div class="absolute top-[-20%] left-[10%] w-[50%] h-[50%] rounded-full bg-blue-600/5 blur-[120px] mix-blend-screen"></div>
      <div class="absolute bottom-[-10%] right-[10%] w-[40%] h-[40%] rounded-full bg-purple-600/5 blur-[120px] mix-blend-screen"></div>
    </div>

    <Toast />
    <TravelWifiModal />

    <Navbar v-if="!hideNavbar" />
    <main class="relative z-10">
      <slot />
    </main>
    <Footer v-if="!hideNavbar" />
  </div>
</template>