<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AuthService from '@/services/auth.service'

const router = useRouter()

const name = ref('')
const email = ref('')
const phone = ref('')
const otp = ref('')
const loading = ref(false)
const step = ref(1)

const requestOtp = () => {
  if (!name.value || !email.value || !phone.value || phone.value.length < 10) {
    alert('Please fill out all fields correctly.')
    return
  }
  
  // Simulate an API call to send the OTP
  loading.value = true
  setTimeout(() => {
    loading.value = false
    step.value = 2
  }, 500)
}

const handleSignup = async () => {
  loading.value = true
  try {
    // Pass name, phone, and email to the signup service
    await AuthService.signup(name.value, phone.value, email.value)
    
    alert('Sign Up Successful! Please log in.')
    router.push('/login')
  } catch (error) {
    console.error('Signup failed:', error)
    alert('Signup Failed. Please check the console.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center pt-20 px-4 relative z-10 bg-[#090a0f]">
    <!-- Cinematic Background -->
    <div class="absolute inset-0 z-0 pointer-events-none">
      <img src="https://nioxott.test/admin_assets/images/placeholder.png" class="w-full h-full object-cover opacity-20" alt="Background" />
      <div class="absolute inset-0 bg-gradient-to-b from-[#090a0f]/40 via-[#090a0f]/80 to-[#090a0f]"></div>
    </div>

    <div class="bg-[#1a1c23]/80 backdrop-blur-xl p-8 md:p-10 rounded-2xl border border-white/10 w-full max-w-md shadow-[0_0_50px_rgba(0,0,0,0.8)] relative z-10">
      <h2 class="text-3xl font-black text-white mb-8 text-center tracking-tight">Create Account</h2>
      <form @submit.prevent="step === 1 ? requestOtp() : handleSignup()" class="space-y-5 overflow-hidden">
        <transition name="fade" mode="out-in">
          <div v-if="step === 1" key="details-step" class="space-y-5">
            <div>
              <label class="block text-gray-400 text-sm font-bold mb-2">Full Name</label>
              <input v-model="name" type="text" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3.5 rounded-lg focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors" placeholder="Enter your full name" required />
            </div>
            <div>
              <label class="block text-gray-400 text-sm font-bold mb-2">Email Address</label>
              <input v-model="email" type="email" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3.5 rounded-lg focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors" placeholder="Enter your email" required />
            </div>
            <div>
              <label class="block text-gray-400 text-sm font-bold mb-2">Phone Number</label>
              <input v-model="phone" type="tel" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3.5 rounded-lg focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors" placeholder="Enter your phone number" required />
            </div>
          </div>
          
          <div v-else key="otp-step">
            <div class="flex justify-between items-center mb-2">
              <label class="block text-gray-400 text-sm font-bold">Enter OTP</label>
              <button type="button" @click="step = 1" class="text-xs text-blue-400 hover:text-blue-300 transition-colors">Edit Details</button>
            </div>
            <p class="text-xs text-gray-500 mb-4">We've sent a code to <span class="text-white">{{ phone }}</span></p>
            <input v-model="otp" type="password" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3.5 rounded-lg focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors" placeholder="Enter 6-digit OTP" required />
          </div>
        </transition>
        
        <button type="submit" :disabled="loading" class="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-black py-4 rounded-xl transition-all duration-300 mt-6 shadow-[0_0_20px_rgba(59,130,246,0.4)] disabled:opacity-50">
          <span v-if="loading">Please wait...</span>
          <span v-else-if="step === 1">Continue</span>
          <span v-else>Verify & Sign Up</span>
        </button>
      </form>
      <p class="text-gray-400 text-sm text-center mt-8 font-medium">
        Already have an account? <router-link to="/login" class="text-blue-400 hover:text-blue-300 hover:underline transition-colors">Sign In</router-link>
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