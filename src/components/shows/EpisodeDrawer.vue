<script setup>
defineProps({
  isOpen: Boolean,
  episodes: Array,
  currentEpisodeId: Number
})
defineEmits(['update:isOpen', 'select-episode'])
</script>

<template>
  <div class="relative z-[200]">
    <!-- Backdrop -->
    <transition name="fade">
      <div v-if="isOpen" @click="$emit('update:isOpen', false)" class="fixed inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto"></div>
    </transition>

    <!-- Drawer -->
    <transition name="slide-right">
      <div v-if="isOpen" class="fixed inset-y-0 right-0 w-80 md:w-96 bg-[#0f1014]/95 backdrop-blur-3xl border-l border-white/10 flex flex-col shadow-2xl pointer-events-auto">
        <!-- Header -->
        <div class="p-6 flex items-center justify-between border-b border-white/10">
          <h3 class="text-xl font-black text-white tracking-wide">Episodes</h3>
          <button @click="$emit('update:isOpen', false)" class="text-gray-400 hover:text-white transition-all hover:scale-110">
            <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>
        
        <!-- Episodes List -->
        <div class="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-hide">
          <div 
            v-for="ep in episodes" 
            :key="ep.id"
            @click="$emit('select-episode', ep)"
            class="flex space-x-4 p-3 rounded-xl cursor-pointer transition-all duration-300 group"
            :class="currentEpisodeId === ep.id ? 'bg-white/10 border border-white/20 shadow-[0_0_20px_rgba(255,255,255,0.1)]' : 'hover:bg-white/5 border border-transparent'"
          >
            <!-- Thumbnail -->
            <div class="relative w-32 h-20 flex-shrink-0 rounded-lg overflow-hidden bg-gray-800">
              <SkeletonImage 
                :src="ep.image" 
                :alt="ep.title" 
                aspect="video"
                custom-class="w-full h-full"
                img-class="w-full h-full object-cover opacity-80 group-hover:scale-110 transition-transform duration-500" 
                rounded="rounded-none"
              >
                <div class="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity z-20" :class="currentEpisodeId === ep.id ? '!opacity-100' : ''">
                  <svg v-if="currentEpisodeId !== ep.id" class="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20"><path d="M4 4l12 6-12 6V4z"></path></svg>
                  <span v-else class="text-blue-500 font-bold text-xs uppercase tracking-wider drop-shadow-md">Playing</span>
                </div>
              </SkeletonImage>
            </div>

            
            <!-- Details -->
            <div class="flex-1 flex flex-col justify-center">
              <h4 class="text-sm font-bold text-white mb-1 line-clamp-2 leading-snug" :class="currentEpisodeId === ep.id ? 'text-blue-400' : ''">{{ ep.episodeNumber }}. {{ ep.title }}</h4>
              <span class="text-xs font-mono text-gray-400">{{ ep.duration }}</span>
            </div>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.4s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.slide-right-enter-active, .slide-right-leave-active { transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1); }
.slide-right-enter-from, .slide-right-leave-to { transform: translateX(100%); }
</style>