<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import AuthService from '@/services/auth.service'
import { useAuth } from '@/store/useAuth'
import { 
  Play, Film, Tv, Flame, Sparkles, ShieldCheck, 
  MessageSquare, Wifi, CheckCircle2, ArrowRight, 
  RefreshCw, Lock, ChevronRight, AlertCircle, Eye
} from 'lucide-vue-next'

const router = useRouter()
const route = useRoute()
const { setUser } = useAuth()

const step = ref(1) // 1: Mobile Input, 2: OTP Verification
const phone = ref('')
const otpDigits = ref(['', '', '', ''])
const otpInputs = ref([])
const loading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const resendCountdown = ref(0)
let timerInterval = null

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
    const res = await AuthService.sendOtp(cleanPhone, 'login')
    const msg = res?.Niox_Play_App?.[0]?.msg || res?.msg || 'OTP dispatched to your WhatsApp.'
    successMessage.value = msg
    step.value = 2
    startResendTimer(30)
    
    // Auto-focus first OTP digit box
    nextTick(() => {
      otpInputs.value[0]?.focus()
    })
  } catch (error) {
    console.error('Failed to dispatch WhatsApp OTP:', error)
    errorMessage.value = error?.response?.data?.msg || 'Could not send WhatsApp OTP. Please try again.'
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

    setUser({ 
      user_id: userData.user_id || userData.id || 1, 
      ...userData 
    })

    const redirectPath = route.query.redirect || '/'
    router.push(redirectPath)
  } catch (error) {
    console.error('Login failed:', error)
    errorMessage.value = error?.response?.data?.message || error?.response?.data?.Niox_Play_App?.[0]?.msg || 'Authentication failed. Please verify your OTP.'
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
    <header class="relative z-20 w-full px-6 sm:px-12 py-5 flex items-center justify-between">
      <router-link to="/" class="flex items-center gap-3 group">
        <div class="relative">
          <div class="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl blur-xs opacity-75 group-hover:opacity-100 transition duration-300"></div>
          <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="relative w-9 h-9 sm:w-10 sm:h-10 object-contain drop-shadow" />
        </div>
        <div class="flex flex-col">
          <span class="font-black text-lg sm:text-xl tracking-wider text-white flex items-center gap-1.5">
            NIOX <span class="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">PLAY</span>
          </span>
          <span class="text-[9px] uppercase tracking-widest text-blue-400 font-bold -mt-0.5">OTT & In-Bus Entertainment</span>
        </div>
      </router-link>

      <!-- Guest Explore Button -->
      <router-link 
        to="/" 
        class="text-xs sm:text-sm font-bold text-slate-400 hover:text-white px-4 py-2 rounded-full border border-white/10 hover:border-white/20 bg-white/5 backdrop-blur-md transition-all flex items-center gap-1.5"
      >
        <span>Explore as Guest</span>
        <ChevronRight class="w-3.5 h-3.5" />
      </router-link>
    </header>

    <!-- 3. MAIN DUAL-COLUMN OTT SHOWCASE CONTAINER -->
    <main class="relative z-10 flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 md:py-12 flex items-center justify-center">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center w-full max-w-5xl">
        
        <!-- LEFT BILLBOARD (Visible on Desktop / Tablet) -->
        <div class="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-6">
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-black tracking-wider uppercase w-max backdrop-blur-md shadow-[0_0_15px_rgba(59,130,246,0.15)]">
            <Sparkles class="w-3.5 h-3.5 animate-pulse text-blue-400" />
            <span>Next-Gen Smart OTT Platform</span>
          </div>

          <h1 class="text-4xl xl:text-5xl font-black text-white leading-tight tracking-tight">
            Non-Stop Cinema. <br />
            <span class="bg-gradient-to-r from-blue-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
              Zero Mobile Data.
            </span>
          </h1>

          <p class="text-slate-400 text-sm xl:text-base leading-relaxed">
            Watch thousands of blockbuster movies, popular web series, live TV channels, and Masala shorts. Stream for 100% free with in-bus smart Wi-Fi or anytime on 4G/5G.
          </p>

          <!-- Feature Cards Grid -->
          <div class="grid grid-cols-2 gap-3.5 pt-2">
            <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md flex items-start gap-3 hover:bg-white/[0.06] transition-all">
              <div class="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                <Wifi class="w-4 h-4" />
              </div>
              <div>
                <h4 class="text-xs font-black text-white">Free In-Bus Wi-Fi</h4>
                <p class="text-[11px] text-slate-400 mt-0.5">5,000+ TakeBus coaches</p>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md flex items-start gap-3 hover:bg-white/[0.06] transition-all">
              <div class="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <MessageSquare class="w-4 h-4" />
              </div>
              <div>
                <h4 class="text-xs font-black text-white">1-Tap WhatsApp OTP</h4>
                <p class="text-[11px] text-slate-400 mt-0.5">No passwords needed</p>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md flex items-start gap-3 hover:bg-white/[0.06] transition-all">
              <div class="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                <Film class="w-4 h-4" />
              </div>
              <div>
                <h4 class="text-xs font-black text-white">4K & Dolby Audio</h4>
                <p class="text-[11px] text-slate-400 mt-0.5">Ultra HD theatrical quality</p>
              </div>
            </div>

            <div class="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md flex items-start gap-3 hover:bg-white/[0.06] transition-all">
              <div class="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                <Flame class="w-4 h-4" />
              </div>
              <div>
                <h4 class="text-xs font-black text-white">Masala Shorts</h4>
                <p class="text-[11px] text-slate-400 mt-0.5">Fast vertical reels & clips</p>
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT AUTH CARD (Glassmorphic Luxury OTT Box) -->
        <div class="lg:col-span-6 w-full max-w-md mx-auto">
          <div class="relative rounded-3xl bg-[#0e1017]/80 backdrop-blur-2xl border border-white/10 shadow-[0_20px_70px_rgba(0,0,0,0.8)] p-6 sm:p-9 overflow-hidden">
            <!-- Top Subtle Border Glow -->
            <div class="absolute -top-px left-8 right-8 h-px bg-gradient-to-r from-transparent via-blue-500 to-transparent"></div>

            <!-- Card Header -->
            <div class="text-center mb-6 sm:mb-7">
              <div class="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white mx-auto mb-3.5 shadow-lg shadow-blue-500/25">
                <Play class="w-6 h-6 fill-white ml-0.5" />
              </div>
              <h2 class="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {{ step === 1 ? 'Sign In / Register' : 'Enter Verification Code' }}
              </h2>
              <p class="text-xs text-slate-400 mt-1.5 font-medium">
                {{ step === 1 ? 'Enter your 10-digit mobile number to get instant access' : 'Enter the 4-digit code sent directly to your WhatsApp' }}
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
            <form @submit.prevent="step === 1 ? requestOtp() : handleLogin()" class="space-y-5">
              
              <!-- STEP 1: 10-Digit Mobile Input -->
              <div v-if="step === 1" class="space-y-4">
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300">
                      WhatsApp Mobile Number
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

                <!-- Instant WhatsApp Delivery Badge -->
                <div class="p-3 rounded-2xl bg-[#0f1d18]/60 border border-emerald-500/20 flex items-center gap-2.5">
                  <div class="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                    <MessageSquare class="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div class="text-[11px] text-emerald-200/90 font-medium">
                    OTP will be delivered directly via official <strong>WhatsApp</strong> in &lt; 2s.
                  </div>
                </div>

                <!-- Submit CTA Button -->
                <button 
                  type="submit" 
                  :disabled="loading || phone.length < 10"
                  class="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-blue-600/30 hover:shadow-blue-600/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <span v-if="loading" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>{{ loading ? 'Sending WhatsApp OTP...' : 'Get WhatsApp OTP →' }}</span>
                </button>
              </div>

              <!-- STEP 2: 4-Digit OTP Boxes -->
              <div v-else class="space-y-4">
                <!-- Verified Phone Display -->
                <div class="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <span class="text-sm">📱</span>
                    <div>
                      <div class="text-[10px] uppercase font-bold text-slate-400">Recipient Mobile</div>
                      <div class="text-xs font-black text-white font-mono">+91 {{ phone }}</div>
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
                    <span v-else>Resend Code</span>
                  </button>
                </div>

                <!-- Verify CTA Button -->
                <button 
                  type="submit" 
                  :disabled="loading || otpValue.length < 4"
                  class="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 hover:from-emerald-500 hover:to-blue-500 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-emerald-600/30 hover:shadow-emerald-600/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <span v-if="loading" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>{{ loading ? 'Verifying Code...' : 'Verify & Watch Now →' }}</span>
                </button>
              </div>
            </form>

            <!-- Card Bottom Trust Note -->
            <div class="mt-6 pt-5 border-t border-white/10 flex items-center justify-center gap-2 text-[11px] text-slate-400">
              <Lock class="w-3.5 h-3.5 text-slate-400" />
              <span>256-Bit Encrypted & WhatsApp Protected</span>
            </div>

            <!-- Switch to Sign up link -->
            <p class="text-xs text-slate-400 text-center mt-4">
              Need a new account? 
              <router-link to="/signup" class="text-blue-400 hover:text-blue-300 font-bold hover:underline ml-1">
                Create Account
              </router-link>
            </p>
          </div>
        </div>

      </div>
    </main>

    <!-- 4. FOOTER -->
    <footer class="relative z-10 w-full py-4 text-center text-xs text-slate-400 border-t border-white/5 bg-[#07080c]/80 backdrop-blur-md">
      <div class="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
        <p>© 2026 NIOX Play OTT. All rights reserved.</p>
        <div class="flex items-center gap-4 text-[11px]">
          <a href="/terms" class="hover:text-slate-300 transition-colors">Terms of Use</a>
          <span>•</span>
          <a href="/privacy" class="hover:text-slate-300 transition-colors">Privacy Policy</a>
          <span>•</span>
          <a href="/help" class="hover:text-slate-300 transition-colors">Help Center</a>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
@keyframes pulse-subtle {
  0%, 100% { opacity: 0.15; transform: scale(1); }
  50% { opacity: 0.25; transform: scale(1.05); }
}

.animate-pulse-subtle {
  animation: pulse-subtle 8s infinite ease-in-out;
}
</style>

<style scoped>
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}
</style>