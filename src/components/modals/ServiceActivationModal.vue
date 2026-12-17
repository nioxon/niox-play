<template>
  <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4">
    <!-- Backdrop -->
    <div class="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity" @click="close"></div>

    <!-- Modal Content -->
    <div class="relative z-10 w-full max-w-lg rounded-3xl bg-[#0e121c] border border-white/15 p-6 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.9)] overflow-hidden">
      <!-- Top Accent Glow -->
      <div 
        class="absolute top-0 left-0 right-0 h-1.5"
        :class="serviceType === 'creator' ? 'bg-gradient-to-r from-purple-500 via-indigo-500 to-pink-500' : 'bg-gradient-to-r from-blue-500 via-cyan-500 to-emerald-500'"
      ></div>

      <!-- Close Button -->
      <button 
        @click="close" 
        class="absolute top-5 right-5 p-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all text-xs font-bold"
      >
        ✕
      </button>

      <!-- Header Icon & Title -->
      <div class="text-center mb-6">
        <div 
          class="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3 shadow-lg"
          :class="serviceType === 'creator' ? 'bg-purple-500/20 border border-purple-500/30' : 'bg-blue-500/20 border border-blue-500/30'"
        >
          <span>{{ serviceType === 'creator' ? '🎬' : '📢' }}</span>
        </div>

        <h3 class="text-xl sm:text-2xl font-black text-white">
          {{ serviceType === 'creator' ? 'Activate Creator Studio' : 'Activate Advertiser Console' }}
        </h3>
        <p class="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          {{ serviceType === 'creator' 
              ? 'Monetize your video catalog and publish content directly to thousands of bus passengers across India.' 
              : 'Launch targeted video ad campaigns across in-bus entertainment screens and mobile streamers.' }}
        </p>
      </div>

      <!-- User Profile Snapshot -->
      <div class="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 mb-5 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-purple-600 flex items-center justify-center font-black text-white text-sm">
            {{ user?.name?.charAt(0) || 'P' }}
          </div>
          <div>
            <div class="text-xs font-bold text-white">{{ user?.name || 'NIOX Passenger' }}</div>
            <div class="text-[11px] text-slate-400 font-mono">+91 {{ user?.phone || user?.mobile || '9693150417' }}</div>
          </div>
        </div>
        <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
          Verified User
        </span>
      </div>

      <!-- Service Specific Input -->
      <div class="space-y-4 mb-6">
        <div>
          <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-1.5">
            {{ serviceType === 'creator' ? 'Channel / Production Name' : 'Company / Brand Name' }}
          </label>
          <input 
            v-model="entityName"
            type="text" 
            :placeholder="serviceType === 'creator' ? 'e.g. CineVibe Studios' : 'e.g. Acme Travel Services'"
            class="w-full px-4 py-3 rounded-xl bg-[#08090e] border border-white/20 text-white font-bold text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label class="block text-[11px] font-black uppercase tracking-wider text-slate-300 mb-1.5">
            Business Email
          </label>
          <input 
            v-model="entityEmail"
            type="email" 
            :placeholder="`${user?.phone || 'contact'}@nioxon.cloud`"
            class="w-full px-4 py-3 rounded-xl bg-[#08090e] border border-white/20 text-white font-bold text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex flex-col sm:flex-row gap-3">
        <button 
          @click="close"
          class="sm:flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs transition-all"
        >
          Cancel
        </button>

        <button 
          @click="handleActivate"
          :disabled="loading || !entityName.trim()"
          class="sm:flex-1 py-3 rounded-xl text-white font-black text-xs uppercase tracking-wider shadow-lg transition-all flex items-center justify-center gap-1.5"
          :class="serviceType === 'creator' 
            ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 shadow-purple-600/30' 
            : 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 shadow-blue-600/30'"
        >
          <span v-if="loading" class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
          <span>{{ loading ? 'Activating...' : '1-Click Activate ➔' }}</span>
        </button>
      </div>

      <!-- Info Footer -->
      <p class="text-[10px] text-center text-slate-500 mt-4">
        Linked automatically with your master NIOX ID. No additional password required.
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { useAuth } from '@/store/useAuth';
import axios from 'axios';

const props = defineProps({
  isOpen: Boolean,
  serviceType: {
    type: String,
    default: 'creator' // 'creator' | 'advertiser'
  }
});

const emit = defineEmits(['close', 'activated']);

const { user } = useAuth();
const entityName = ref('');
const entityEmail = ref('');
const loading = ref(false);

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    entityName.value = user.value?.name ? `${user.value.name}'s Studio` : '';
    entityEmail.value = user.value?.email || `${user.value?.phone || 'user'}@nioxon.cloud`;
  }
});

const close = () => {
  emit('close');
};

const handleActivate = async () => {
  loading.value = true;
  try {
    const { getMasterApiBase } = await import('@/utils/ecosystem');
    const masterBase = getMasterApiBase();
    const targetEndpoint = props.serviceType === 'creator'
      ? `${masterBase}/creator/register`
      : `${masterBase}/advertiser/register`;

    let ssoToken = null;
    try {
      const regRes = await axios.post(targetEndpoint, {
        name: entityName.value,
        email: entityEmail.value,
        mobile: user.value?.phone || user.value?.mobile,
        user_id: user.value?.id || user.value?.user_id,
      }, {
        headers: { Authorization: `Bearer ${user.value?.token}` }
      });
      ssoToken = regRes.data?.data?.token || regRes.data?.token;
    } catch (err) {
      console.warn('Direct master registration fallback:', err);
    }

    if (!ssoToken) {
      try {
        const ssoRes = await axios.post(`${masterBase}/auth/sso/token`, {
          mobile: user.value?.phone || user.value?.mobile,
          target_app: props.serviceType,
          name: entityName.value,
          email: entityEmail.value
        });
        ssoToken = ssoRes.data?.token;
      } catch (ssoErr) {
        console.warn('Fallback SSO token generation failed:', ssoErr);
      }
    }

    emit('activated', {
      type: props.serviceType,
      name: entityName.value
    });

    close();

    // Redirect to respective console with SSO
    const { buildEcosystemUrl } = await import('@/utils/ecosystem');
    const baseUrl = buildEcosystemUrl(props.serviceType === 'creator' ? 'creator' : 'ads');

    const ssoUrl = ssoToken
      ? `${baseUrl}/?sso_token=${encodeURIComponent(ssoToken)}`
      : baseUrl;
    
    window.open(ssoUrl, '_blank', 'noopener,noreferrer');
  } catch (err) {
    console.error('Activation failed:', err);
  } finally {
    loading.value = false;
  }
};
</script>
