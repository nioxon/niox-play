<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const mobile = ref('')
const isLoading = ref(false)
const errorMessage = ref('')

const handleRegister = () => {
  errorMessage.value = ''
  
  // Frontend Validation
  if (!/^[0-9]{10}$/.test(mobile.value)) {
    errorMessage.value = 'Please enter a valid 10-digit mobile number.'
    return
  }

  isLoading.value = true
  
  // Mock API registration request
  setTimeout(() => {
    isLoading.value = false
    // On success, redirect to home (or login)
    router.push('/')
  }, 1500)
}
</script>

<template>
  <div class="relative min-h-screen flex items-center justify-center bg-[#090a0f] overflow-hidden px-4 font-sans py-12">
    <!-- Cinematic Background -->
    <div class="absolute inset-0 z-0 pointer-events-none">
      <img src="https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1920&q=80" alt="Background" class="w-full h-full object-cover opacity-30" />
      <div class="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-[#090a0f]/80 to-[#090a0f]/40"></div>
      <div class="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-[#090a0f]/60 to-[#090a0f]"></div>
    </div>

    <!-- Glassmorphic Register Card -->
    <div class="relative z-10 w-full max-w-md bg-white/5 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 md:p-10 shadow-[0_0_50px_rgba(0,0,0,0.5)] transform transition-all duration-500 animate-fade-in-up mt-8">
      <div class="text-center mb-8">
        <h1 class="text-3xl md:text-4xl font-black text-white tracking-tight mb-2 drop-shadow-lg">Create Account</h1>
        <p class="text-gray-400 font-medium text-sm">Join NIOXPLAY for unlimited entertainment</p>
      </div>

      <!-- Error Message Alert -->
      <transition name="fade">
        <div v-if="errorMessage" class="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-3 text-red-400">
          <svg class="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
          <p class="text-sm font-medium">{{ errorMessage }}</p>
        </div>
      </transition>

      <form @submit.prevent="handleRegister" class="space-y-5">
        <div>
          <label class="block text-xs font-bold text-gray-300 mb-1.5 uppercase tracking-wide">Mobile Number</label>
          <input v-model="mobile" type="tel" required placeholder="Enter 10-digit mobile number" class="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent transition-all" />
        </div>

        <button type="submit" :disabled="isLoading" class="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-black py-4 rounded-xl shadow-[0_0_20px_rgba(59,130,246,0.4)] hover:shadow-[0_0_30px_rgba(59,130,246,0.6)] hover:-translate-y-0.5 transition-all duration-300 disabled:opacity-70 disabled:hover:translate-y-0 flex items-center justify-center text-lg mt-2">
          <svg v-if="isLoading" class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
          {{ isLoading ? 'Creating Account...' : 'Sign Up' }}
        </button>
      </form>

      <div class="mt-8 text-center text-sm font-medium text-gray-400">
        Already have an account? 
        <router-link to="/login" class="text-white font-bold hover:text-blue-400 transition-colors ml-1">Sign in</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

@keyframes fade-in-up {
  0% { opacity: 0; transform: translateY(20px); }
  100% { opacity: 1; transform: translateY(0); }
}
.animate-fade-in-up {
  animation: fade-in-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
</style>