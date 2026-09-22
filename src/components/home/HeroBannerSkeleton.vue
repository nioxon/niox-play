<template>
  <div class="relative w-full h-[65vh] md:h-[80vh] lg:h-[85vh] flex items-end md:items-center pb-24 md:pb-20 overflow-hidden bg-[#090a0f] select-none pointer-events-none">
    
    <!-- Shimmering Cinematic Backdrop -->
    <div class="absolute inset-0 skeleton-shimmer">
      <!-- Gradient blending layers matching HeroBanner -->
      <div class="absolute inset-0 bg-gradient-to-r from-[#090a0f] via-[#090a0f]/80 to-transparent hidden md:block w-3/4 z-10"></div>
      <div class="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/40 to-transparent z-10"></div>
      <div class="absolute bottom-0 w-full h-48 md:h-64 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/95 to-transparent z-10"></div>
    </div>

    <!-- Content Skeletons -->
    <div class="relative z-20 px-4 md:px-12 w-full max-w-3xl md:mt-20 flex flex-col items-center md:items-start text-center md:text-left">
      <!-- Trending Badge Skeleton -->
      <div class="w-28 md:w-36 h-6 md:h-7 rounded-full skeleton-card mb-4 md:mb-5"></div>

      <!-- OTT Meta Tags Skeleton -->
      <div class="flex items-center space-x-2 md:space-x-3 mb-4 md:mb-5">
        <div class="w-12 h-4 rounded skeleton-card"></div>
        <div class="w-2 h-2 rounded-full bg-white/10"></div>
        <div class="w-16 h-4 rounded skeleton-card"></div>
        <div class="w-2 h-2 rounded-full bg-white/10"></div>
        <div class="w-12 h-5 rounded-md skeleton-card"></div>
        <div class="w-2 h-2 rounded-full bg-white/10"></div>
        <div class="w-12 h-4 rounded skeleton-card"></div>
      </div>

      <!-- Hero Title Skeleton -->
      <div class="w-3/4 md:w-96 lg:w-[460px] h-12 md:h-16 lg:h-20 rounded-2xl skeleton-card mb-4 md:mb-6"></div>

      <!-- Description Skeleton (3 lines) -->
      <div class="w-full max-w-xl space-y-2.5 mb-8 md:mb-10 flex flex-col items-center md:items-start">
        <div class="w-full h-3.5 md:h-4 rounded skeleton-card"></div>
        <div class="w-11/12 h-3.5 md:h-4 rounded skeleton-card"></div>
        <div class="w-3/4 h-3.5 md:h-4 rounded skeleton-card"></div>
      </div>

      <!-- Action Buttons Skeleton -->
      <div class="flex items-center space-x-4 w-full md:w-auto justify-center md:justify-start">
        <div class="w-36 md:w-44 h-12 md:h-14 rounded-xl skeleton-card"></div>
        <div class="w-36 md:w-44 h-12 md:h-14 rounded-xl skeleton-card"></div>
      </div>
    </div>

    <!-- Rating Box Skeleton (Right Side) -->
    <div class="absolute bottom-28 md:bottom-32 right-0 z-20 hidden md:block">
      <div class="w-16 h-8 rounded-l-md skeleton-card"></div>
    </div>

    <!-- Carousel Indicators Skeleton -->
    <div class="absolute bottom-6 md:bottom-8 right-4 md:right-12 z-20 flex space-x-2 md:space-x-3 items-center">
      <div class="w-8 md:w-12 h-1.5 md:h-2 rounded-full skeleton-card"></div>
      <div class="w-2 h-2 rounded-full skeleton-card"></div>
      <div class="w-2 h-2 rounded-full skeleton-card"></div>
      <div class="w-2 h-2 rounded-full skeleton-card"></div>
    </div>
  </div>
</template>
