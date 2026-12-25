<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { resolveMediaUrl } from '@/store/api'

const props = defineProps({
  src: {
    type: String,
    default: ''
  },
  alt: {
    type: String,
    default: ''
  },
  aspect: {
    type: String,
    default: 'poster', // 'poster' (2/3), 'video' (16/9), 'shorts' (9/16), 'square' (1/1), 'banner', 'avatar', 'custom'
    validator: (v) => ['poster', 'video', 'shorts', 'square', 'banner', 'avatar', 'custom'].includes(v)
  },
  rounded: {
    type: String,
    default: 'rounded-xl'
  },
  customClass: {
    type: String,
    default: ''
  },
  imgClass: {
    type: String,
    default: ''
  },
  fallbackSrc: {
    type: String,
    default: '/assets/placeholder.png'
  },
  loading: {
    type: String,
    default: 'lazy'
  }
})

const isLoaded = ref(false)
const hasError = ref(false)
const normalizeSrc = (raw) => {
  if (!raw) return props.fallbackSrc
  const val = String(raw).trim()
  if (!val || val.startsWith('/assets/') || val.startsWith('data:') || val.startsWith('blob:')) {
    return val || props.fallbackSrc
  }
  return resolveMediaUrl(val)
}
const currentSrc = ref(normalizeSrc(props.src))

// Watch src changes and re-trigger skeleton shimmer
watch(() => props.src, (newVal) => {
  currentSrc.value = normalizeSrc(newVal)
  isLoaded.value = false
  hasError.value = false
}, { immediate: true })

const handleEdgeChange = () => {
  const updated = normalizeSrc(props.src)
  if (updated && updated !== currentSrc.value) {
    currentSrc.value = updated
    isLoaded.value = false
    hasError.value = false
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('niox-edge-status-changed', handleEdgeChange)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('niox-edge-status-changed', handleEdgeChange)
  }
})

const aspectClass = computed(() => {
  switch (props.aspect) {
    case 'poster':
      return 'aspect-[2/3]'
    case 'video':
      return 'aspect-video'
    case 'shorts':
      return 'aspect-[9/16]'
    case 'square':
      return 'aspect-square'
    case 'avatar':
      return 'aspect-square rounded-full'
    case 'banner':
      return 'w-full h-full'
    default:
      return ''
  }
})

const handleLoad = () => {
  isLoaded.value = true
}

const handleError = () => {
  hasError.value = true
  if (currentSrc.value !== props.fallbackSrc) {
    currentSrc.value = props.fallbackSrc
  } else {
    isLoaded.value = true
  }
}
</script>

<template>
  <div 
    :class="[
      'relative overflow-hidden select-none',
      aspectClass,
      rounded,
      customClass,
      !isLoaded ? 'skeleton-card' : 'bg-transparent'
    ]"
  >
    <!-- Shimmer Skeleton Layer (Visible while image is fetching) -->
    <div 
      v-if="!isLoaded"
      class="absolute inset-0 skeleton-card flex items-center justify-center pointer-events-none z-10 transition-opacity duration-300"
      :class="isLoaded ? 'opacity-0' : 'opacity-100'"
    >
      <!-- Subtle Brand Glyph Icon in center of Skeleton -->
      <div class="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center opacity-40">
        <svg class="w-3.5 h-3.5 text-white/40" fill="currentColor" viewBox="0 0 20 20">
          <path d="M4 4l12 6-12 6V4z"></path>
        </svg>
      </div>
    </div>

    <!-- Actual Media Image -->
    <img 
      v-if="currentSrc"
      :src="currentSrc" 
      :alt="alt"
      :loading="loading"
      @load="handleLoad"
      @error="handleError"
      :class="[
        'w-full h-full object-cover image-fade-in',
        isLoaded ? 'opacity-100' : 'opacity-0',
        imgClass
      ]"
    />

    <!-- Fallback if error persists -->
    <div 
      v-else-if="hasError" 
      class="absolute inset-0 flex flex-col items-center justify-center bg-[#141720] text-gray-500 p-2 text-center"
    >
      <svg class="w-6 h-6 mb-1 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
      </svg>
      <span class="text-[10px] font-bold text-gray-500 uppercase tracking-wider">No Media</span>
    </div>

    <!-- Slot for hover overlays or progress bars -->
    <slot />
  </div>
</template>
