<script setup>
import { useToast } from '@/store/useToast'

const { toastMessage, toastType, isVisible, hideToast } = useToast()
</script>

<template>
  <transition name="slide-fade">
    <div 
      v-if="isVisible" 
      class="fixed top-24 md:top-28 left-1/2 -translate-x-1/2 z-[9999] px-5 py-3 md:px-6 md:py-3.5 rounded-full shadow-[0_20px_40px_rgba(0,0,0,0.5)] backdrop-blur-xl border flex items-center gap-3 transition-all duration-300"
      :class="{
        'bg-red-500/20 border-red-500/50 text-red-100': toastType === 'error',
        'bg-green-500/20 border-green-500/50 text-green-100': toastType === 'success',
        'bg-blue-500/20 border-blue-500/50 text-blue-100': toastType === 'info'
      }"
    >
      <!-- Icon based on type -->
      <svg v-if="toastType === 'error'" class="w-5 h-5 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
      <svg v-else-if="toastType === 'success'" class="w-5 h-5 text-green-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
      <svg v-else class="w-5 h-5 text-blue-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>

      <span class="font-bold text-xs md:text-sm drop-shadow-md whitespace-nowrap">{{ toastMessage }}</span>
      
      <button @click="hideToast" class="ml-2 p-1 hover:bg-white/10 rounded-full transition-colors flex-shrink-0">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
      </button>
    </div>
  </transition>
</template>

<style scoped>
.slide-fade-enter-active, .slide-fade-leave-active { transition: all 0.4s cubic-bezier(0.25, 1, 0.5, 1); }
.slide-fade-enter-from, .slide-fade-leave-to {
  transform: translate(-50%, -150%);
  opacity: 0;
}
</style>