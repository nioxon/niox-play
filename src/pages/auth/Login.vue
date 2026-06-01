<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AuthService from '@/services/auth.service'
import { useAuth } from '@/store/useAuth'

const router = useRouter()
const { setUser } = useAuth()

const phone = ref('1234567890')
const otp = ref('1234')
const loading = ref(false)
const step = ref(1)

const requestOtp = () => {
  if (!phone.value || phone.value.length < 10) {
    alert('Please enter a valid phone number')
    return
  }
  
  // Simulate an API call to send the OTP
  loading.value = true
  setTimeout(() => {
    loading.value = false
    step.value = 2
  }, 500)
}

const handleLogin = async () => {
  loading.value = true
  try {
    const response = await AuthService.login(phone.value, otp.value)
    let userData = response?.Niox_Play_App || response?.data || response

    // If the API returns the user payload encapsulated inside a single-item array, unpack it
    if (Array.isArray(userData)) {
      userData = userData[0]
    }

    // Map missing user_id if needed, but save to localStorage
    setUser({ 
      user_id: userData.user_id || userData.id || 1, 
      ...userData 
    })

    router.push('/')
  } catch (error) {
    console.error('Login failed:', error)
    alert('Login Failed. Please check the console.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center pt-20 px-4 relative z-10 bg-[#090a0f]">
    <!-- Cinematic Background -->
    <div class="absolute inset-0 z-0 pointer-events-none">
      <img src="/assets/placeholder.png" class="w-full h-full object-cover opacity-20" alt="Background" />
      <div class="absolute inset-0 bg-gradient-to-b from-[#090a0f]/40 via-[#090a0f]/80 to-[#090a0f]"></div>
    </div>

    <div class="bg-[#1a1c23]/80 backdrop-blur-xl p-8 md:p-10 rounded-2xl border border-white/10 w-full max-w-md shadow-[0_0_50px_rgba(0,0,0,0.8)] relative z-10">
      <h2 class="text-3xl font-black text-white mb-8 text-center tracking-tight">Welcome Back</h2>
      <form @submit.prevent="step === 1 ? requestOtp() : handleLogin()" class="space-y-5 overflow-hidden">
        <transition name="fade" mode="out-in">
          <div v-if="step === 1" key="phone-step">
            <label class="block text-gray-400 text-sm font-bold mb-2">Phone Number</label>
            <input v-model="phone" type="tel" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3.5 rounded-lg focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors" placeholder="Enter your phone number" required />
          </div>
          
          <div v-else key="otp-step">
            <div class="flex justify-between items-center mb-2">
              <label class="block text-gray-400 text-sm font-bold">Enter OTP</label>
              <button type="button" @click="step = 1" class="text-xs text-blue-400 hover:text-blue-300 transition-colors">Edit Number</button>
            </div>
            <p class="text-xs text-gray-500 mb-4">We've sent a code to <span class="text-white">{{ phone }}</span></p>
            <input v-model="otp" type="password" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3.5 rounded-lg focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors" placeholder="Enter 6-digit OTP" required />
          </div>
        </transition>
        
        <button type="submit" :disabled="loading" class="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-black py-4 rounded-xl transition-all duration-300 mt-6 shadow-[0_0_20px_rgba(59,130,246,0.4)] disabled:opacity-50">
          <span v-if="loading">Please wait...</span>
          <span v-else-if="step === 1">Continue</span>
          <span v-else>Verify & Login</span>
        </button>
      </form>
      <p class="text-gray-400 text-sm text-center mt-8 font-medium">
        Don't have an account? <router-link to="/signup" class="text-blue-400 hover:text-blue-300 hover:underline transition-colors">Sign Up</router-link>
      </p>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}
</style>