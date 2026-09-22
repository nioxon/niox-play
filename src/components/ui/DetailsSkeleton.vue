<script setup>
defineProps({
  type: {
    type: String,
    default: 'movie', // 'movie', 'show', 'masala'
    validator: (v) => ['movie', 'show', 'masala'].includes(v)
  }
})
</script>

<template>
  <!-- Masala Details Skeleton Layout -->
  <div v-if="type === 'masala'" class="pb-20 pt-24 md:pt-32 px-4 md:px-12 max-w-[1600px] mx-auto select-none pointer-events-none">
    <div class="flex flex-col md:flex-row gap-8 md:gap-16 items-center md:items-start">
      <!-- 9:16 Poster Skeleton -->
      <div class="w-[280px] sm:w-[320px] md:w-[380px] aspect-[9/16] rounded-2xl skeleton-card flex-shrink-0 border border-white/10"></div>
      
      <!-- Right Info Skeletons -->
      <div class="flex-1 w-full mt-4 md:mt-10 flex flex-col items-center md:items-start space-y-4">
        <div class="w-32 h-6 rounded-full skeleton-card"></div>
        <div class="w-3/4 md:w-96 h-12 md:h-16 rounded-xl skeleton-card"></div>
        <div class="w-48 h-4 rounded skeleton-card"></div>
        <div class="w-full max-w-xl space-y-2 py-4">
          <div class="w-full h-3.5 rounded skeleton-card"></div>
          <div class="w-5/6 h-3.5 rounded skeleton-card"></div>
          <div class="w-2/3 h-3.5 rounded skeleton-card"></div>
        </div>
        <div class="flex space-x-4 pt-2">
          <div class="w-40 h-12 md:h-14 rounded-xl skeleton-card"></div>
          <div class="w-14 h-12 md:h-14 rounded-xl skeleton-card"></div>
          <div class="w-14 h-12 md:h-14 rounded-xl skeleton-card"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Movie & Show Details Skeleton Layout -->
  <div v-else class="pb-20 select-none pointer-events-none">
    <!-- Cinematic Backdrop Skeleton -->
    <div class="relative w-full h-[55vh] md:h-[75vh] skeleton-shimmer flex items-center justify-center overflow-hidden">
      <!-- Gradients -->
      <div class="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/40 to-transparent z-10"></div>
      <div class="absolute inset-0 bg-gradient-to-r from-[#090a0f] via-transparent to-transparent hidden md:block w-3/4 z-10"></div>

      <!-- Play Button Skeleton -->
      <div class="relative z-20 flex items-center justify-center">
        <div class="w-20 h-20 md:w-28 md:h-28 rounded-full skeleton-card border border-white/10"></div>
      </div>
    </div>

    <!-- Metadata Section -->
    <div class="relative z-20 px-4 md:px-12 -mt-16 md:-mt-32 max-w-5xl">
      <!-- Title Bar -->
      <div class="w-3/4 md:w-96 lg:w-[480px] h-10 md:h-14 rounded-xl skeleton-card mb-4"></div>
      
      <!-- Metadata Badges -->
      <div class="flex items-center space-x-3 mb-6">
        <div class="w-14 h-5 rounded skeleton-card"></div>
        <div class="w-2 h-2 rounded-full bg-white/10"></div>
        <div class="w-16 h-5 rounded skeleton-card"></div>
        <div class="w-2 h-2 rounded-full bg-white/10"></div>
        <div class="w-16 h-5 rounded-md skeleton-card"></div>
        <div class="w-2 h-2 rounded-full bg-white/10"></div>
        <div class="w-14 h-5 rounded skeleton-card"></div>
      </div>

      <!-- Description Paragraph -->
      <div class="space-y-2.5 mb-8 max-w-2xl">
        <div class="w-full h-3.5 md:h-4 rounded skeleton-card"></div>
        <div class="w-11/12 h-3.5 md:h-4 rounded skeleton-card"></div>
        <div class="w-4/5 h-3.5 md:h-4 rounded skeleton-card"></div>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center space-x-4 mb-12">
        <div class="w-40 md:w-48 h-12 md:h-14 rounded-xl skeleton-card"></div>
        <div class="w-12 md:w-14 h-12 md:h-14 rounded-xl skeleton-card"></div>
        <div class="w-12 md:w-14 h-12 md:h-14 rounded-xl skeleton-card"></div>
      </div>
    </div>

    <!-- Show Episodes Skeleton -->
    <div v-if="type === 'show'" class="relative z-20 px-4 md:px-12 mt-8 max-w-5xl space-y-4">
      <div class="w-36 h-7 rounded-lg skeleton-card mb-6"></div>
      <div v-for="n in 3" :key="'ep-skel-' + n" class="flex flex-col sm:flex-row gap-4 p-4 rounded-xl skeleton-card border border-white/5">
        <div class="w-full sm:w-48 md:w-60 aspect-video rounded-lg skeleton-shimmer flex-shrink-0"></div>
        <div class="flex-1 space-y-2.5 py-2">
          <div class="w-1/2 h-5 rounded skeleton-shimmer"></div>
          <div class="w-full h-3.5 rounded skeleton-shimmer"></div>
          <div class="w-4/5 h-3.5 rounded skeleton-shimmer"></div>
        </div>
      </div>
    </div>

    <!-- Movie Cast Skeletons -->
    <div v-else class="px-4 md:px-12 mt-12 max-w-5xl relative z-20">
      <div class="w-36 h-7 rounded-lg skeleton-card mb-6"></div>
      <div class="flex space-x-6">
        <div v-for="n in 5" :key="'cast-skel-' + n" class="flex flex-col items-center space-y-3">
          <div class="w-16 h-16 md:w-20 md:h-20 rounded-full skeleton-card border border-white/10"></div>
          <div class="w-14 h-3 rounded skeleton-card"></div>
        </div>
      </div>
    </div>

    <!-- Row Skeleton ("More Like This") -->
    <div class="px-4 md:px-8 mt-12 border-t border-white/5 pt-8">
      <div class="w-40 h-6 rounded skeleton-card mb-4"></div>
      <div class="flex space-x-4 overflow-hidden">
        <div v-for="n in 6" :key="'row-skel-' + n" class="flex-none w-32 md:w-44 aspect-[2/3] rounded-xl skeleton-card border border-white/5"></div>
      </div>
    </div>
  </div>
</template>
