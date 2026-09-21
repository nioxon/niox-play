<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import AuthService from '@/services/auth.service'
import { MessageSquare, Smartphone, CheckCircle2, AlertCircle } from 'lucide-vue-next'

const router = useRouter()

const phone = ref('')
const otp = ref('')
const otpChannel = ref('whatsapp') // 'whatsapp' | 'sms'
const loading = ref(false)
const step = ref(1)
const errorMessage = ref('')
const successMessage = ref('')

const requestOtp = async () => {
  const cleanPhone = phone.value.replace(/[^0-9]/g, '').slice(-10)
  if (cleanPhone.length !== 10) {
    errorMessage.value = 'Please enter a valid 10-digit mobile number.'
    return
  }
  
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const res = await AuthService.sendOtp(cleanPhone, 'signup', otpChannel.value)
    const channelName = otpChannel.value === 'sms' ? 'Text Message' : 'WhatsApp'
    const msg = res?.Niox_Play_App?.[0]?.msg || res?.msg || `OTP code dispatched via ${channelName}.`
    successMessage.value = msg
    step.value = 2
  } catch (error) {
    console.error('Failed to dispatch OTP:', error)
    const channelName = otpChannel.value === 'sms' ? 'Text Message' : 'WhatsApp'
    errorMessage.value = error?.response?.data?.msg || `Could not dispatch ${channelName} OTP. Please try again.`
  } finally {
    loading.value = false
  }
}

const handleSignup = async () => {
  if (!otp.value.trim()) {
    errorMessage.value = 'Please enter the verification code'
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

    router.push('/')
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
      <div class="absolute inset-0 bg-gradient-to-b from-[#090a0f]/40 via-[#090a0f]/80 to-[#090a0f]"></div>
    </div>

    <div class="bg-[#1a1c23]/90 backdrop-blur-xl p-8 md:p-10 rounded-3xl border border-white/10 w-full max-w-md shadow-[0_0_50px_rgba(0,0,0,0.8)] relative z-10">
      
      <div class="text-center mb-6">
        <img src="@/assets/logo/logo-icon.png" alt="NIOX Play" class="w-14 h-14 mx-auto mb-3 object-contain" />
        <h2 class="text-2xl sm:text-3xl font-black text-white tracking-tight">
          {{ step === 1 ? 'Create Account' : 'Verification Code' }}
        </h2>
        <p class="text-xs text-slate-400 mt-1">
          {{ step === 1 ? 'Enter your 10-digit mobile number to access all NioxPlay' : (otpChannel === 'sms' ? 'Enter the code sent to your SMS inbox' : 'Enter the code sent directly to your WhatsApp') }}
        </p>
      </div>

      <!-- Alert Message -->
      <div v-if="errorMessage" class="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-2">
        <AlertCircle class="w-4 h-4 text-red-400 shrink-0" />
        <span>{{ errorMessage }}</span>
      </div>

      <div v-if="successMessage && step === 2" class="mb-5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2">
        <CheckCircle2 class="w-4 h-4 text-emerald-400 shrink-0" />
        <span>{{ successMessage }}</span>
      </div>

      <form @submit.prevent="step === 1 ? requestOtp() : handleSignup()" class="space-y-4">
        
        <!-- STEP 1: Mobile Number & Radio Choice -->
        <div v-if="step === 1" class="space-y-4">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">Mobile Number</label>
            <div class="flex rounded-2xl border border-white/15 bg-[#08090e] overflow-hidden focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
              <div class="flex items-center gap-1.5 px-4 bg-white/5 border-r border-white/10 select-none text-xs font-bold text-slate-300">
                <span>🇮🇳 +91</span>
              </div>
              <input 
                :value="phone" 
                @input="e => phone = e.target.value.replace(/[^0-9]/g, '').slice(0, 10)"
                type="tel" 
                maxlength="10"
                pattern="[0-9]{10}"
                inputmode="numeric"
                required 
                placeholder="Enter 10-digit number" 
                autofocus
                class="w-full bg-transparent text-white font-mono font-bold tracking-wider px-4 py-3.5 focus:outline-none text-sm" 
              />
            </div>
          </div>

          <!-- OTP Delivery Method: Radio Choice -->
          <div class="space-y-2">
            <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300">
              Select OTP Delivery Method
            </label>
            <div class="grid grid-cols-2 gap-2.5">
              
              <!-- Option 1: WhatsApp Radio Choice -->
              <label 
                @click="otpChannel = 'whatsapp'"
                class="relative flex items-center gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all select-none"
                :class="otpChannel === 'whatsapp' 
                  ? 'bg-emerald-500/10 border-emerald-500/60 shadow-[0_0_15px_rgba(16,185,129,0.15)]' 
                  : 'bg-white/[0.03] border-white/10 hover:border-white/20'"
              >
                <input 
                  type="radio" 
                  name="otpChannel" 
                  value="whatsapp" 
                  :checked="otpChannel === 'whatsapp'"
                  class="sr-only"
                />
                <div 
                  class="w-4 h-4 rounded-full border flex items-center justify-center shrink-0"
                  :class="otpChannel === 'whatsapp' ? 'border-emerald-400 bg-emerald-500/20' : 'border-slate-500 bg-transparent'"
                >
                  <div v-if="otpChannel === 'whatsapp'" class="w-2 h-2 rounded-full bg-emerald-400"></div>
                </div>
                <div class="min-w-0">
                  <div class="text-xs font-bold text-white truncate">WhatsApp</div>
                  <div class="text-[10px] text-emerald-300/80 font-medium">Instant OTP</div>
                </div>
              </label>

              <!-- Option 2: Text Message (SMS) Radio Choice -->
              <label 
                @click="otpChannel = 'sms'"
                class="relative flex items-center gap-2.5 p-3 rounded-2xl border cursor-pointer transition-all select-none"
                :class="otpChannel === 'sms' 
                  ? 'bg-blue-500/10 border-blue-500/60 shadow-[0_0_15px_rgba(59,130,246,0.15)]' 
                  : 'bg-white/[0.03] border-white/10 hover:border-white/20'"
              >
                <input 
                  type="radio" 
                  name="otpChannel" 
                  value="sms" 
                  :checked="otpChannel === 'sms'"
                  class="sr-only"
                />
                <div 
                  class="w-4 h-4 rounded-full border flex items-center justify-center shrink-0"
                  :class="otpChannel === 'sms' ? 'border-blue-400 bg-blue-500/20' : 'border-slate-500 bg-transparent'"
                >
                  <div v-if="otpChannel === 'sms'" class="w-2 h-2 rounded-full bg-blue-400"></div>
                </div>
                <div class="min-w-0">
                  <div class="text-xs font-bold text-white truncate">Text SMS</div>
                  <div class="text-[10px] text-blue-300/80 font-medium">Standard SMS</div>
                </div>
              </label>

            </div>
          </div>

          <button 
            type="submit" 
            :disabled="loading || phone.length < 10" 
            class="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-black py-4 rounded-2xl transition-all shadow-lg shadow-blue-600/30 disabled:opacity-40 cursor-pointer active:scale-[0.98]"
          >
            <span v-if="loading">Sending OTP...</span>
            <span v-else>{{ otpChannel === 'sms' ? 'Get OTP on Text SMS →' : 'Get OTP on WhatsApp →' }}</span>
          </button>
        </div>
        
        <!-- STEP 2: OTP Verification -->
        <div v-else class="space-y-4">
          <div class="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between text-xs">
            <div>
              <div class="font-mono font-bold text-white">+91 {{ phone }}</div>
              <div class="text-[10px] text-slate-400">
                OTP sent via {{ otpChannel === 'sms' ? 'Text Message (SMS)' : 'WhatsApp' }}
              </div>
            </div>
            <button type="button" @click="step = 1" class="text-blue-400 hover:underline font-bold cursor-pointer">
              Change
            </button>
          </div>

          <div>
            <label class="block text-gray-400 text-xs font-bold uppercase tracking-wider mb-2 text-center">Enter Security Code</label>
            <input 
              v-model="otp" 
              type="tel"
              inputmode="numeric" 
              maxlength="4"
              class="w-full bg-[#08090e] border border-white/20 text-white font-mono text-center tracking-[0.5em] text-2xl font-black px-4 py-3.5 rounded-2xl focus:outline-none focus:border-blue-500 transition-colors" 
              placeholder="••••" 
              required 
            />
          </div>

          <div class="flex items-center justify-between text-xs pt-1">
            <button type="button" @click="step = 1" class="font-bold text-slate-400 hover:text-white cursor-pointer">
              ← Back
            </button>
            <button 
              type="button" 
              @click="requestOtp" 
              :disabled="loading"
              class="font-bold text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              {{ otpChannel === 'sms' ? 'Resend Text SMS' : 'Resend on WhatsApp' }}
            </button>
          </div>

          <button 
            type="submit" 
            :disabled="loading || otp.length < 4" 
            class="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-black py-4 rounded-2xl transition-all shadow-lg shadow-blue-600/30 disabled:opacity-40 cursor-pointer active:scale-[0.98]"
          >
            <span v-if="loading">Verifying Code...</span>
            <span v-else>Confirm & Sign In →</span>
          </button>
        </div>

      </form>

      <p class="text-gray-400 text-xs text-center mt-6 font-medium">
        Already have an account? <router-link to="/login" class="text-blue-400 hover:text-blue-300 hover:underline font-bold transition-colors">Sign In</router-link>
      </p>
    </div>
  </div>
</template>