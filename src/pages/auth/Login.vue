<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import AuthService from '@/services/auth.service'
import { useAuth } from '@/store/useAuth'
import { useWallet } from '@/store/useWallet'
import axios from 'axios'
import { 
  Play, Film, Tv, Flame, Sparkles, ShieldCheck, 
  MessageSquare, Smartphone, Wifi, CheckCircle2, ArrowRight, 
  RefreshCw, Lock, ChevronRight, AlertCircle, Eye,
  User, Heart, Sparkle
} from 'lucide-vue-next'

const router = useRouter()
const route = useRoute()
const { setUser } = useAuth()
const { fetchWallet } = useWallet()

const step = ref(1) // 1: Mobile Input, 2: OTP Verification, 3: First-time Profile Setup
const phone = ref('')
const otpChannel = ref('whatsapp') // 'whatsapp' | 'sms'
const otpDigits = ref(['', '', '', ''])
const otpInputs = ref([])
const loading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const resendCountdown = ref(0)
let timerInterval = null

// Step 3 Profile fields
const userName = ref('')
const userGender = ref('male') // 'male' | 'female' | 'other'
const watchingProfile = ref('Personal') // 'Personal' | 'Family' | 'Kids'
const authenticatedUserData = ref(null)

const otpValue = computed(() => otpDigits.value.join(''))

const startResendTimer = (seconds = 30) => {
  resendCountdown.value = seconds
  if (timerInterval) clearInterval(timerInterval)
  timerInterval = setInterval(() => {
    if (resendCountdown.value > 0) {
      resendCountdown.value--
    } else {
      clearInterval(timerInterval)
    }
  }, 1000)
}

const handlePhoneInput = (e) => {
  phone.value = e.target.value.replace(/[^0-9]/g, '').slice(0, 10)
  errorMessage.value = ''
}

const handleOtpInput = (idx, e) => {
  const val = e.target.value.replace(/[^0-9]/g, '')
  otpDigits.value[idx] = val ? val.slice(-1) : ''
  errorMessage.value = ''

  if (val && idx < 3) {
    nextTick(() => {
      otpInputs.value[idx + 1]?.focus()
    })
  }

  // Auto-submit when all 4 digits are filled
  if (otpValue.value.length === 4) {
    handleLogin()
  }
}

const handleOtpKeydown = (idx, e) => {
  if (e.key === 'Backspace' && !otpDigits.value[idx] && idx > 0) {
    otpInputs.value[idx - 1]?.focus()
  }
}

const handleOtpPaste = (e) => {
  e.preventDefault()
  const pasted = (e.clipboardData || window.clipboardData).getData('text').replace(/[^0-9]/g, '').slice(0, 4)
  if (!pasted) return
  const chars = pasted.split('')
  chars.forEach((char, i) => {
    if (i < 4) otpDigits.value[i] = char
  })
  if (chars.length === 4) {
    handleLogin()
  } else if (otpInputs.value[chars.length]) {
    otpInputs.value[chars.length].focus()
  }
}

const requestOtp = async () => {
  const cleanPhone = phone.value.replace(/[^0-9]/g, '').slice(-10)
  if (cleanPhone.length !== 10) {
    errorMessage.value = 'Please enter a valid 10-digit mobile number'
    return
  }
  
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const res = await AuthService.sendOtp(cleanPhone, 'login', otpChannel.value)
    const channelName = otpChannel.value === 'sms' ? 'Text Message' : 'WhatsApp'
    const msg = res?.Niox_Play_App?.[0]?.msg || res?.msg || `OTP code sent to your ${channelName}.`
    successMessage.value = msg
    step.value = 2
    startResendTimer(30)
    
    // Auto-focus first OTP digit box
    nextTick(() => {
      otpInputs.value[0]?.focus()
    })
  } catch (error) {
    console.error('Failed to dispatch OTP:', error)
    const channelName = otpChannel.value === 'sms' ? 'Text Message' : 'WhatsApp'
    errorMessage.value = error?.response?.data?.msg || `Could not send ${channelName} OTP. Please try again.`
  } finally {
    loading.value = false
  }
}

const handleResendOtp = async () => {
  if (resendCountdown.value > 0 || loading.value) return
  await requestOtp()
}

const handleLogin = async () => {
  if (otpValue.value.length < 4) {
    errorMessage.value = 'Please enter the complete 4-digit OTP code'
    return
  }

  loading.value = true
  errorMessage.value = ''
  try {
    const response = await AuthService.login(phone.value, otpValue.value)
    let userData = response?.Niox_Play_App || response?.data || response

    if (Array.isArray(userData)) {
      userData = userData[0]
    }

    if (userData?.success === '0') {
      errorMessage.value = userData.msg || 'Invalid OTP code. Please check your WhatsApp and try again.'
      return
    }

    authenticatedUserData.value = {
      user_id: userData.user_id || userData.id || 1,
      ...userData
    }

    // Check if user is first-time / new user or has placeholder name
    const isNew = Boolean(userData.is_new_user) || 
      !userData.name || 
      userData.name.startsWith('Passenger_') || 
      userData.name.startsWith('User_')

    if (isNew) {
      userName.value = (userData.name && !userData.name.startsWith('User_') && !userData.name.startsWith('Passenger_')) ? userData.name : ''
      step.value = 3
      return
    }

    // Complete login and redirect
    setUser(authenticatedUserData.value)
    await fetchWallet()

    const redirectPath = route.query.redirect || '/'
    router.push(redirectPath)
  } catch (error) {
    console.error('Login failed:', error)
    errorMessage.value = error?.response?.data?.message || error?.response?.data?.Niox_Play_App?.[0]?.msg || 'Authentication failed. Please verify your OTP.'
  } finally {
    loading.value = false
  }
}

const handleProfileComplete = async () => {
  if (!userName.value.trim()) {
    errorMessage.value = 'Please enter your name to personalize your cinema experience.'
    return
  }

  loading.value = true
  errorMessage.value = ''

  try {
    const user = authenticatedUserData.value || {}
    const token = user.token

    // Update profile on master cloud API
    if (token) {
      try {
        await axios.post('https://master-api.nioxon.cloud/api/v1/passenger/auth/update-profile', {
          name: userName.value.trim(),
          gender: userGender.value,
          watching_profile: watchingProfile.value,
        }, {
          headers: { Authorization: `Bearer ${token}` }
        })
      } catch (err) {
        console.warn('Master profile update warning:', err)
      }
    }

    // Update local user auth state
    const updatedUser = {
      ...user,
      name: userName.value.trim(),
      gender: userGender.value,
      watching_profile: watchingProfile.value,
    }

    setUser(updatedUser)
    await fetchWallet()

    const redirectPath = route.query.redirect || '/'
    router.push(redirectPath)
  } catch (err) {
    console.error('Failed to complete profile:', err)
    errorMessage.value = 'Could not save profile details. Proceeding to app...'
    setUser(authenticatedUserData.value)
    router.push('/')
  } finally {
    loading.value = false
  }
}

const changeNumber = () => {
  step.value = 1
  otpDigits.value = ['', '', '', '']
  errorMessage.value = ''
  successMessage.value = ''
}

onUnmounted(() => {
  if (timerInterval) clearInterval(timerInterval)
})
</script>

<template>
  <div class="min-h-screen bg-[#07080c] text-white flex flex-col justify-between relative overflow-hidden font-sans selection:bg-blue-600 selection:text-white">
    <!-- 1. CINEMATIC AMBIENT POSTER WALL & GLOWS -->
    <div class="absolute inset-0 pointer-events-none z-0">
      <!-- Ambient Radial Glows -->
      <div class="absolute -top-40 -left-40 w-[600px] h-[600px] bg-blue-600/20 rounded-full blur-[140px]"></div>
      <div class="absolute top-1/3 -right-40 w-[550px] h-[550px] bg-indigo-600/15 rounded-full blur-[150px]"></div>
      <div class="absolute -bottom-40 left-1/3 w-[600px] h-[600px] bg-purple-600/15 rounded-full blur-[140px]"></div>

      <!-- Backdrop Poster Tiles Collage Simulation -->
      <div class="absolute inset-0 opacity-[0.14] grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 p-4 transform -rotate-3 scale-110">
        <div class="aspect-[2/3] bg-gradient-to-br from-blue-900/40 to-slate-900/60 rounded-xl border border-white/5 shadow-lg flex items-end p-2">
          <span class="text-[9px] font-bold text-slate-400">JAILER 2</span>
        </div>
        <div class="aspect-[2/3] bg-gradient-to-br from-indigo-900/40 to-slate-900/60 rounded-xl border border-white/5 shadow-lg flex items-end p-2">
          <span class="text-[9px] font-bold text-slate-400">MIRZAPUR</span>
        </div>
        <div class="aspect-[2/3] bg-gradient-to-br from-purple-900/40 to-slate-900/60 rounded-xl border border-white/5 shadow-lg flex items-end p-2">
          <span class="text-[9px] font-bold text-slate-400">KGF CHAPTER 3</span>
        </div>
        <div class="aspect-[2/3] bg-gradient-to-br from-rose-900/40 to-slate-900/60 rounded-xl border border-white/5 shadow-lg flex items-end p-2">
          <span class="text-[9px] font-bold text-slate-400">SALAR 2</span>
        </div>
        <div class="aspect-[2/3] bg-gradient-to-br from-blue-900/40 to-slate-900/60 rounded-xl border border-white/5 shadow-lg flex items-end p-2">
          <span class="text-[9px] font-bold text-slate-400">PUSHPA 2</span>
        </div>
        <div class="aspect-[2/3] bg-gradient-to-br from-emerald-900/40 to-slate-900/60 rounded-xl border border-white/5 shadow-lg flex items-end p-2">
          <span class="text-[9px] font-bold text-slate-400">PANCHAYAT</span>
        </div>
      </div>

      <!-- Dark Vignette & Mesh Gradient Overlay -->
      <div class="absolute inset-0 bg-gradient-to-t from-[#07080c] via-[#07080c]/85 to-[#07080c]/60 backdrop-blur-[2px]"></div>
    </div>

    <!-- 2. BRAND TOP HEADER -->
    <header 
      class="relative z-20 w-full px-6 sm:px-12 pb-5 flex items-center justify-between"
      :style="{ paddingTop: 'max(20px, calc(16px + env(safe-area-inset-top, 0px)))' }"
    >
      <router-link to="/" class="flex items-center gap-2.5 group">
        <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="w-9 h-9 sm:w-10 sm:h-10 object-contain" />
        <img src="@/assets/logo/logo-text.png" alt="NIOX Play" class="h-6 sm:h-7 object-contain" />
      </router-link>
    </header>

    <!-- 3. MAIN DUAL-COLUMN SHOWCASE CONTAINER -->
    <main class="relative z-10 flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 md:py-12 flex items-center justify-center">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center w-full max-w-5xl">
        
        <!-- LEFT BILLBOARD (Visible on Desktop / Tablet) -->
        <div class="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-6">
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-black tracking-wider uppercase w-max backdrop-blur-md shadow-[0_0_15px_rgba(59,130,246,0.15)]">
            <Sparkles class="w-3.5 h-3.5 animate-pulse text-blue-400" />
            <span>Unlimited Entertainment</span>
          </div>

          <h1 class="text-4xl xl:text-5xl font-black text-white leading-tight tracking-tight">
            Non-Stop Cinema. <br />
            <span class="bg-gradient-to-r from-blue-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
              Zero Mobile Data.
            </span>
          </h1>

          <p class="text-slate-400 text-sm xl:text-base leading-relaxed">
            Watch thousands of blockbuster movies, popular web series, and Masala shorts. Earn real NioxCoins on ads & streaks, redeemable across TakeBus and Highway Dining.
          </p>

          <!-- Feature Cards Grid -->
          <div class="grid grid-cols-2 gap-3.5 pt-2">
            <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md flex items-start gap-3 hover:bg-white/[0.06] transition-all">
              <div class="p-2 rounded-xl bg-blue-500/20 text-blue-400 shrink-0">
                <Wifi class="w-4 h-4" />
              </div>
              <div>
                <div class="text-xs font-bold text-white">In-Bus Fast Wi-Fi</div>
                <div class="text-[11px] text-slate-400">Stream zero mobile data</div>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md flex items-start gap-3 hover:bg-white/[0.06] transition-all">
              <div class="p-2 rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
                <Flame class="w-4 h-4" />
              </div>
              <div>
                <div class="text-xs font-bold text-white">NioxCoin Rewards</div>
                <div class="text-[11px] text-slate-400">Earn coins by watching</div>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md flex items-start gap-3 hover:bg-white/[0.06] transition-all">
              <div class="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 shrink-0">
                <Film class="w-4 h-4" />
              </div>
              <div>
                <div class="text-xs font-bold text-white">Movies & Shows</div>
                <div class="text-[11px] text-slate-400">Latest HD regional cinema</div>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md flex items-start gap-3 hover:bg-white/[0.06] transition-all">
              <div class="p-2 rounded-xl bg-rose-500/20 text-rose-400 shrink-0">
                <Sparkles class="w-4 h-4" />
              </div>
              <div>
                <div class="text-xs font-bold text-white">Masala Shorts 🔥</div>
                <div class="text-[11px] text-slate-400">Non-stop viral reels</div>
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT AUTH CARD (Glassmorphism Modal) -->
        <div class="lg:col-span-6 w-full max-w-md mx-auto">
          <div class="relative overflow-hidden rounded-3xl bg-[#0e1017]/90 border border-white/15 p-6 sm:p-8 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.8)] transition-all">
            
            <!-- Ambient Card Top Accent Line -->
            <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500"></div>

            <!-- Card Header -->
            <div class="text-center mb-6">
              <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="w-14 h-14 mx-auto mb-3 object-contain" />
              <h2 class="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {{ step === 1 ? 'Sign In / Register' : (step === 2 ? 'Verification Code' : 'Who is Watching?') }}
              </h2>
              <p class="text-xs text-slate-400 mt-1.5 font-medium">
                {{ step === 1 ? 'Enter your 10-digit mobile number to access all NioxPlay' : (step === 2 ? (otpChannel === 'sms' ? 'Enter the 4-digit code sent to your SMS inbox' : 'Enter the 4-digit code sent to your WhatsApp') : 'Personalize your profile to complete setup') }}
              </p>
            </div>

            <!-- Error Banner -->
            <div 
              v-if="errorMessage" 
              class="mb-5 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in"
            >
              <AlertCircle class="w-4 h-4 text-rose-400 shrink-0" />
              <span>{{ errorMessage }}</span>
            </div>

            <!-- Success Banner -->
            <div 
              v-if="successMessage && step === 2" 
              class="mb-5 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in"
            >
              <CheckCircle2 class="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{{ successMessage }}</span>
            </div>

            <!-- Form Flow -->
            <form @submit.prevent="step === 1 ? requestOtp() : (step === 2 ? handleLogin() : handleProfileComplete())" class="space-y-5">
              
              <!-- STEP 1: 10-Digit Mobile Input & Delivery Radio Choice -->
              <div v-if="step === 1" class="space-y-4">
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300">
                      Mobile Number
                    </label>
                    <span class="text-[10px] text-blue-400 font-bold bg-blue-500/10 px-2 py-0.5 rounded-md">
                      10 Digits Only
                    </span>
                  </div>

                  <!-- Unified Mobile Input with +91 Badge -->
                  <div class="flex rounded-2xl border border-white/15 bg-[#08090e] focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all overflow-hidden shadow-inner">
                    <div class="flex items-center gap-1.5 px-4 bg-white/5 border-r border-white/10 select-none">
                      <span class="text-base">🇮🇳</span>
                      <span class="text-xs font-black text-slate-200">+91</span>
                    </div>
                    <input 
                      :value="phone"
                      @input="handlePhoneInput"
                      type="tel" 
                      inputmode="numeric"
                      maxlength="10"
                      pattern="[0-9]{10}"
                      placeholder="Enter 10-digit number"
                      autofocus
                      class="w-full px-4 py-3.5 bg-transparent text-white font-mono font-bold text-base tracking-wider placeholder-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                <!-- OTP Delivery Method: Radio Choice -->
                <div>
                  <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-2">
                    Select OTP Delivery Method
                  </label>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    
                    <!-- Option 1: WhatsApp Radio Choice -->
                    <label 
                      @click="otpChannel = 'whatsapp'"
                      class="relative flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all duration-200 select-none"
                      :class="otpChannel === 'whatsapp' 
                        ? 'bg-emerald-500/10 border-emerald-500/60 shadow-[0_0_15px_rgba(16,185,129,0.15)]' 
                        : 'bg-white/[0.03] border-white/10 hover:border-white/20 hover:bg-white/[0.06]'"
                    >
                      <input 
                        type="radio" 
                        name="otpChannel" 
                        value="whatsapp" 
                        :checked="otpChannel === 'whatsapp'"
                        class="sr-only"
                      />
                      <!-- Radio Indicator Dot -->
                      <div 
                        class="w-4 h-4 rounded-full border flex items-center justify-center transition-all shrink-0"
                        :class="otpChannel === 'whatsapp' ? 'border-emerald-400 bg-emerald-500/20' : 'border-slate-500 bg-transparent'"
                      >
                        <div v-if="otpChannel === 'whatsapp'" class="w-2 h-2 rounded-full bg-emerald-400"></div>
                      </div>

                      <div class="flex items-center gap-2.5 min-w-0">
                        <div class="w-7 h-7 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
                          <MessageSquare class="w-3.5 h-3.5 text-emerald-400" />
                        </div>
                        <div class="min-w-0">
                          <div class="text-xs font-bold text-white truncate">Get OTP on WhatsApp</div>
                          <div class="text-[10px] text-emerald-300/80 font-medium">Instant delivery</div>
                        </div>
                      </div>
                    </label>

                    <!-- Option 2: Text Message (SMS) Radio Choice -->
                    <label 
                      @click="otpChannel = 'sms'"
                      class="relative flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all duration-200 select-none"
                      :class="otpChannel === 'sms' 
                        ? 'bg-blue-500/10 border-blue-500/60 shadow-[0_0_15px_rgba(59,130,246,0.15)]' 
                        : 'bg-white/[0.03] border-white/10 hover:border-white/20 hover:bg-white/[0.06]'"
                    >
                      <input 
                        type="radio" 
                        name="otpChannel" 
                        value="sms" 
                        :checked="otpChannel === 'sms'"
                        class="sr-only"
                      />
                      <!-- Radio Indicator Dot -->
                      <div 
                        class="w-4 h-4 rounded-full border flex items-center justify-center transition-all shrink-0"
                        :class="otpChannel === 'sms' ? 'border-blue-400 bg-blue-500/20' : 'border-slate-500 bg-transparent'"
                      >
                        <div v-if="otpChannel === 'sms'" class="w-2 h-2 rounded-full bg-blue-400"></div>
                      </div>

                      <div class="flex items-center gap-2.5 min-w-0">
                        <div class="w-7 h-7 rounded-xl bg-blue-500/20 flex items-center justify-center shrink-0">
                          <Smartphone class="w-3.5 h-3.5 text-blue-400" />
                        </div>
                        <div class="min-w-0">
                          <div class="text-xs font-bold text-white truncate">Get OTP on Text SMS</div>
                          <div class="text-[10px] text-blue-300/80 font-medium">Text message</div>
                        </div>
                      </div>
                    </label>

                  </div>
                </div>

                <!-- Submit CTA Button -->
                <button 
                  type="submit" 
                  :disabled="loading || phone.length < 10"
                  class="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <span v-if="loading" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>{{ loading ? 'Sending OTP...' : (otpChannel === 'sms' ? 'Get OTP on Text SMS →' : 'Get OTP on WhatsApp →') }}</span>
                </button>
              </div>

              <!-- STEP 2: 4-Digit OTP Boxes -->
              <div v-else-if="step === 2" class="space-y-4">
                <!-- Verified Phone Display -->
                <div class="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                  <div class="flex items-center gap-2.5">
                    <div 
                      class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      :class="otpChannel === 'sms' ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'"
                    >
                      <component :is="otpChannel === 'sms' ? Smartphone : MessageSquare" class="w-4 h-4" />
                    </div>
                    <div>
                      <div class="text-xs font-black text-white font-mono">+91 {{ phone }}</div>
                      <div class="text-[10px] text-slate-400">
                        OTP sent via {{ otpChannel === 'sms' ? 'Text Message (SMS)' : 'WhatsApp' }}
                      </div>
                    </div>
                  </div>
                  <button 
                    type="button" 
                    @click="changeNumber" 
                    class="text-xs font-bold text-blue-400 hover:text-blue-300 hover:underline cursor-pointer"
                  >
                    Change
                  </button>
                </div>

                <!-- 4 Separate Digit Boxes -->
                <div>
                  <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-2.5 text-center">
                    Enter 4-Digit Security Code
                  </label>
                  <div class="grid grid-cols-4 gap-2.5 sm:gap-3.5 max-w-[280px] mx-auto" @paste="handleOtpPaste">
                    <input 
                      v-for="(digit, idx) in otpDigits" 
                      :key="idx"
                      :ref="el => otpInputs[idx] = el"
                      :value="digit"
                      @input="e => handleOtpInput(idx, e)"
                      @keydown="e => handleOtpKeydown(idx, e)"
                      type="tel" 
                      inputmode="numeric" 
                      maxlength="1"
                      class="aspect-square w-full rounded-2xl bg-[#08090e] border border-white/20 text-center font-mono font-black text-2xl text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all shadow-inner"
                      placeholder="•"
                    />
                  </div>
                </div>

                <!-- Resend Actions -->
                <div class="flex items-center justify-between text-xs pt-1 px-1">
                  <button 
                    type="button" 
                    @click="changeNumber" 
                    class="font-bold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    ← Back
                  </button>

                  <button 
                    type="button" 
                    @click="handleResendOtp" 
                    :disabled="resendCountdown > 0 || loading"
                    class="font-bold text-blue-400 hover:text-blue-300 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <RefreshCw v-if="loading" class="w-3 h-3 animate-spin" />
                    <span v-if="resendCountdown > 0">Resend in {{ resendCountdown }}s</span>
                    <span v-else>{{ otpChannel === 'sms' ? 'Resend Text SMS' : 'Resend on WhatsApp' }}</span>
                  </button>
                </div>

                <!-- Verify CTA Button -->
                <button 
                  type="submit" 
                  :disabled="loading || otpValue.length < 4"
                  class="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <span v-if="loading" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>{{ loading ? 'Verifying Code...' : 'Confirm & Continue →' }}</span>
                </button>
              </div>

              <!-- STEP 3: First-time Profile Setup ("Who is Watching", Name, Gender) -->
              <div v-else-if="step === 3" class="space-y-4">
                <div class="p-3.5 rounded-2xl bg-gradient-to-r from-blue-900/30 to-indigo-900/30 border border-blue-500/30 flex items-center gap-3">
                  <div class="p-2 rounded-xl bg-yellow-500/20 text-yellow-400 shrink-0">
                    <Sparkles class="w-5 h-5" />
                  </div>
                  <div class="text-xs text-blue-200">
                    <strong class="text-white">+100 NioxCoins</strong> welcome bonus unlocked for setting up your profile!
                  </div>
                </div>

                <!-- Full Name Input -->
                <div>
                  <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-1.5">
                    Your Full Name
                  </label>
                  <input 
                    v-model="userName"
                    type="text" 
                    placeholder="e.g. Rahul Sharma"
                    required
                    class="w-full px-4 py-3 rounded-2xl bg-[#08090e] border border-white/20 text-white font-bold text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 transition-all"
                  />
                </div>

                <!-- Gender Selection Chips -->
                <div>
                  <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-2">
                    Gender
                  </label>
                  <div class="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      @click="userGender = 'male'"
                      class="py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                      :class="userGender === 'male' ? 'bg-blue-600 text-white border-blue-400 shadow-md' : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'"
                    >
                      <span>👨</span>
                      <span>Male</span>
                    </button>

                    <button
                      type="button"
                      @click="userGender = 'female'"
                      class="py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                      :class="userGender === 'female' ? 'bg-pink-600 text-white border-pink-400 shadow-md' : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'"
                    >
                      <span>👩</span>
                      <span>Female</span>
                    </button>

                    <button
                      type="button"
                      @click="userGender = 'other'"
                      class="py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                      :class="userGender === 'other' ? 'bg-purple-600 text-white border-purple-400 shadow-md' : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'"
                    >
                      <span>🌟</span>
                      <span>Other</span>
                    </button>
                  </div>
                </div>

                <!-- Who is Watching Profile Type -->
                <div>
                  <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-2">
                    Who is Watching Profile
                  </label>
                  <div class="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      @click="watchingProfile = 'Personal'"
                      class="py-2 px-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1"
                      :class="watchingProfile === 'Personal' ? 'bg-emerald-600/30 text-emerald-300 border-emerald-500' : 'bg-white/5 text-slate-400 border-white/10'"
                    >
                      <span>🎬</span>
                      <span>Personal</span>
                    </button>
                    <button
                      type="button"
                      @click="watchingProfile = 'Family'"
                      class="py-2 px-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1"
                      :class="watchingProfile === 'Family' ? 'bg-amber-600/30 text-amber-300 border-amber-500' : 'bg-white/5 text-slate-400 border-white/10'"
                    >
                      <span>👨‍👩‍👧</span>
                      <span>Family</span>
                    </button>
                    <button
                      type="button"
                      @click="watchingProfile = 'Kids'"
                      class="py-2 px-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1"
                      :class="watchingProfile === 'Kids' ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500' : 'bg-white/5 text-slate-400 border-white/10'"
                    >
                      <span>🍿</span>
                      <span>Kids</span>
                    </button>
                  </div>
                </div>

                <!-- Submit CTA Button -->
                <button 
                  type="submit" 
                  :disabled="loading || !userName.trim()"
                  class="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 hover:from-emerald-500 hover:to-blue-500 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-emerald-600/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <span v-if="loading" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>{{ loading ? 'Saving Profile...' : 'Confirm & Start Watching ➔' }}</span>
                </button>
              </div>

            </form>

          </div>
        </div>

      </div>
    </main>

    <!-- 4. FOOTER NOTE -->
    <footer class="relative z-20 w-full px-6 py-4 text-center text-[11px] text-slate-500 border-t border-white/5 bg-[#07080c]/80 backdrop-blur-sm">
      © {{ new Date().getFullYear() }} NIOX Ecosystem. All Rights Reserved.
    </footer>
  </div>
</template>