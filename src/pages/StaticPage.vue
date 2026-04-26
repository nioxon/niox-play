<script setup>
import { ref, onMounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppService from '@/services/app.service'
import { useAuth } from '@/store/useAuth'

const route = useRoute()
const router = useRouter()
const { userId } = useAuth()

const isLoading = ref(true)
const appDetails = ref({})

// Determine which page to show based on the route parameter (e.g., /page/privacy)
const currentSlug = computed(() => route.params.slug?.toLowerCase() || '')

const pageData = computed(() => {
  const data = appDetails.value
  switch(currentSlug.value) {
    case 'privacy':
    case 'privacy-policy':
      return { title: 'Privacy Policy', content: data.privacy_policy || data.privacy || 'Content currently unavailable.' }
    case 'terms':
    case 'terms-conditions':
      return { title: 'Terms & Conditions', content: data.terms_conditions || data.terms || 'Content currently unavailable.' }
    case 'about':
    case 'about-us':
      return { title: 'About Us', content: data.about_us || data.about || 'Content currently unavailable.' }
    default:
      return { title: 'Page Not Found', content: 'The page you are looking for does not exist.' }
  }
})

const fetchAppDetails = async () => {
  isLoading.value = true
  try {
    const response = await AppService.getAppDetails(userId.value || 1)
    appDetails.value = response?.Niox_Play_App || response?.data || response || {}
  } catch (error) {
    console.error('Failed to fetch app details:', error)
  } finally {
    isLoading.value = false
  }
}

onMounted(fetchAppDetails)

watch(() => route.params.slug, () => {
  window.scrollTo(0, 0)
})
</script>

<template>
  <div class="min-h-screen pt-24 pb-20 px-4 md:px-12 max-w-[1200px] mx-auto relative z-10">
    
    <!-- Loading Spinner -->
    <div v-if="isLoading" class="flex justify-center items-center py-32">
      <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
    </div>

    <!-- Page Content -->
    <div v-else class="bg-[#1a1c23]/60 backdrop-blur-md rounded-3xl border border-white/10 p-6 md:p-12 shadow-2xl">
      <h1 class="text-3xl md:text-5xl font-black text-white tracking-tight mb-8 md:mb-12 border-b border-white/10 pb-6">{{ pageData.title }}</h1>
      
      <!-- Render HTML content returned from the API safely -->
      <div class="prose prose-invert prose-blue max-w-none text-gray-300 font-medium leading-relaxed" v-html="pageData.content"></div>
    </div>
  </div>
</template>