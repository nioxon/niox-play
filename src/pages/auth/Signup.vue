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
const errorMessage = ref('')
const successMessage = ref('')

const requestOtp = async () => {
  const cleanPhone = phone.value.replace(/[^0-9]/g, '').slice(-10)
  if (!name.value.trim() || !email.value.trim() || cleanPhone.length !== 10) {
    errorMessage.value = 'Please fill out all fields with a valid 10-digit mobile number.'
    return
  }
  
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const res = await AuthService.sendOtp(cleanPhone, 'signup')
    const msg = res?.Niox_Play_App?.[0]?.msg || res?.msg || 'OTP dispatched to WhatsApp.'
    successMessage.value = msg
    step.value = 2
  } catch (error) {
    console.error('Failed to dispatch WhatsApp OTP:', error)
    errorMessage.value = error?.response?.data?.msg || 'Could not dispatch OTP. Please try again.'
  } finally {
    loading.value = false
  }
}

const handleSignup = async () => {
  if (!otp.value.trim()) {
    errorMessage.value = 'Please enter the verification code sent to your WhatsApp'
    return
  }

  loading.value = true
  errorMessage.value = ''
  try {
    const res = await AuthService.login(phone.value, otp.value)
    let userData = res?.Niox_Play_App || res?.data || res

    if (Array.isArray(userData)) {
      userData = userData[0]
    }

    if (userData?.success === '0') {
      errorMessage.value = userData.msg || 'Invalid OTP code. Please check and try again.'
      return
    }

    router.push('/login')
  } catch (error) {
    console.error('Signup failed:', error)
    errorMessage.value = error?.response?.data?.message || 'Verification failed. Please check the OTP.'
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
      <h2 class="text-3xl font-black text-white mb-2 text-center tracking-tight">Create Account</h2>
      <p class="text-xs text-gray-400 text-center mb-6">Join NIOX Play to unlock unlimited streaming</p>

      <!-- Alert Message -->
      <div v-if="errorMessage" class="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-2">
        <span>⚠️</span>
        <span>{{ errorMessage }}</span>
      </div>

      <div v-if="successMessage && step === 2" class="mb-5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2">
        <span>💬</span>
        <span>{{ successMessage }}</span>
      </div>

      <form @submit.prevent="step === 1 ? requestOtp() : handleSignup()" class="space-y-5 overflow-hidden">
        <transition name="fade" mode="out-in">
          <div v-if="step === 1" key="details-step" class="space-y-4">
            <div>
              <label class="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-1.5">Full Name</label>
              <input v-model="name" type="text" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors text-sm" placeholder="Enter your full name" required />
            </div>
            <div>
              <label class="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-1.5">Email Address</label>
              <input v-model="email" type="email" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors text-sm" placeholder="Enter your email" required />
            </div>
            <div>
              <label class="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-1.5">WhatsApp Mobile (10-Digit)</label>
              <div class="flex">
                <span class="inline-flex items-center px-3.5 rounded-l-xl border border-r-0 border-white/10 bg-white/5 text-gray-300 text-xs font-bold select-none">
                  🇮🇳 +91
                </span>
                <input 
                  v-model="phone" 
                  type="tel" 
                  maxlength="10"
                  pattern="[0-9]{10}"
                  inputmode="numeric"
                  required 
                  placeholder="9876543210" 
                  @input="e => phone = e.target.value.replace(/[^0-9]/g, '').slice(0, 10)"
                  class="w-full bg-[#090a0f] border border-white/10 text-white font-mono font-bold tracking-wider px-4 py-3 rounded-r-xl focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors text-sm" 
                />
              </div>
            </div>
          </div>
          
          <div v-else key="otp-step">
            <div class="flex justify-between items-center mb-2">
              <label class="block text-gray-400 text-xs font-bold uppercase tracking-wider">WhatsApp Verification Code</label>
              <button type="button" @click="step = 1" class="text-xs text-blue-400 hover:text-blue-300 font-bold transition-colors">Edit Details</button>
            </div>
            <p class="text-xs text-gray-400 mb-3">Code sent to <span class="text-white font-bold font-mono">+91 {{ phone }}</span></p>
            <input 
              v-model="otp" 
              type="text"
              inputmode="numeric" 
              maxlength="6"
              class="w-full bg-[#090a0f] border border-white/10 text-white font-mono text-center tracking-[0.5em] text-xl font-black px-4 py-3.5 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-[#090a0f]/80 transition-colors" 
              placeholder="••••" 
              required 
            />
          </div>
        </transition>
        
        <button type="submit" :disabled="loading || (step === 1 && phone.length < 10)" class="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-black py-4 rounded-xl transition-all duration-300 mt-6 shadow-[0_0_20px_rgba(59,130,246,0.4)] disabled:opacity-50 cursor-pointer">
          <span v-if="loading">Please wait...</span>
          <span v-else-if="step === 1">Get WhatsApp OTP →</span>
          <span v-else>Verify & Complete Registration →</span>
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