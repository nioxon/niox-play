<script setup>
import { computed } from 'vue'

const props = defineProps({
  count: {
    type: Number,
    default: 12
  },
  type: {
    type: String,
    default: 'poster', // 'poster' (2/3), 'shorts' (9/16), 'video' (16/9)
    validator: (v) => ['poster', 'shorts', 'video'].includes(v)
  },
  gridClass: {
    type: String,
    default: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
  }
})

const aspectClass = computed(() => {
  switch (props.type) {
    case 'shorts':
      return 'aspect-[9/16]'
    case 'video':
      return 'aspect-video'
    default:
      return 'aspect-[2/3]'
  }
})
</script>

<template>
  <div :class="['grid gap-4 md:gap-6 select-none pointer-events-none', gridClass]">
    <div 
      v-for="n in count" 
      :key="'grid-skel-' + n"
      :class="[
        'w-full rounded-xl skeleton-card border border-white/5 relative overflow-hidden',
        aspectClass
      ]"
    >
      <!-- Center Brand Glyph in each card skeleton -->
      <div class="absolute inset-0 flex flex-col justify-end p-3 md:p-4">
        <div class="space-y-2 opacity-60">
          <div class="w-3/4 h-3 rounded skeleton-shimmer"></div>
          <div class="w-1/2 h-2.5 rounded skeleton-shimmer"></div>
        </div>
      </div>
    </div>
  </div>
</template>
