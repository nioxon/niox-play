<script setup>
import { ref, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { Trash2, ShieldAlert, CheckCircle2, Smartphone, Mail, ArrowLeft, Lock } from 'lucide-vue-next';
import AuthService from '@/services/auth.service';
import { useAuth } from '@/store/useAuth';

const router = useRouter();
const { user, logout } = useAuth();

const phone = ref((user.value?.phone || user.value?.mobile || '').replace(/[^0-9]/g, '').slice(-10));
const otp = ref('');
const understood = ref(false);
const step = ref(1); // 1: enter phone, 2: verify OTP, 3: completed
const isSending = ref(false);
const isDeleting = ref(false);
const errorMsg = ref('');
const statusMsg = ref('');
const resendTimer = ref(0);
let timerHandle = null;

const cleanPhone = () => String(phone.value || '').replace(/[^0-9]/g, '').slice(-10);

const startCooldown = () => {
  resendTimer.value = 30;
  if (timerHandle) clearInterval(timerHandle);
  timerHandle = setInterval(() => {
    if (resendTimer.value > 0) {
      resendTimer.value -= 1;
    } else {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }, 1000);
};

const sendDeletionOtp = async () => {
  errorMsg.value = '';
  statusMsg.value = '';
  const digits = cleanPhone();
  if (digits.length !== 10) {
    errorMsg.value = 'Please enter a valid 10-digit registered mobile number.';
    return;
  }
  if (!understood.value) {
    errorMsg.value = 'Please confirm that you understand account deletion is permanent.';
    return;
  }

  isSending.value = true;
  try {
    await AuthService.sendOtp(digits, 'delete_account');
    step.value = 2;
    statusMsg.value = `Verification OTP sent via SMS to +91 ${digits}.`;
    startCooldown();
  } catch (err) {
    errorMsg.value = err?.response?.data?.message || 'Could not send verification OTP. Please check your number and try again.';
  } finally {
    isSending.value = false;
  }
};

const confirmDeletion = async () => {
  errorMsg.value = '';
  statusMsg.value = '';
  const digits = cleanPhone();
  const code = String(otp.value || '').trim();
  if (code.length < 4) {
    errorMsg.value = 'Enter the OTP verification code sent to your mobile number.';
    return;
  }

  isDeleting.value = true;
  try {
    await AuthService.deleteAccount(user.value?.user_id || user.value?.id || null, digits, code);
    if (user.value) {
      try {
        await logout();
      } catch {
        localStorage.removeItem('niox_user');
      }
    }
    step.value = 3;
    statusMsg.value = 'Your NioxPlay account and associated personal data have been permanently deleted.';
  } catch (err) {
    errorMsg.value = err?.response?.data?.message || 'Invalid or expired OTP code. Please verify and try again.';
  } finally {
    isDeleting.value = false;
  }
};

onUnmounted(() => {
  if (timerHandle) clearInterval(timerHandle);
});
</script>

<template>
  <div class="min-h-screen bg-[#090a0f] text-white py-10 px-4 sm:px-6 lg:px-8">
    <div class="max-w-3xl mx-auto space-y-6">
      <button
        type="button"
        @click="router.push('/')"
        class="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition"
      >
        <ArrowLeft class="w-4 h-4" />
        <span>Back to NioxPlay</span>
      </button>

      <div class="rounded-2xl bg-[#10131e] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-6">
        <div class="flex items-start gap-4">
          <div class="p-3 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 shrink-0">
            <Trash2 class="w-6 h-6" />
          </div>
          <div>
            <span class="inline-block text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/30 mb-2">
              NioxPlay Account &amp; Data Deletion
            </span>
            <h1 class="text-2xl sm:text-3xl font-black tracking-tight">Delete Your NioxPlay Account</h1>
            <p class="text-sm text-slate-300 mt-1">
              Official account and personal data deletion portal for <strong>NioxPlay</strong> (<code>com.nioxon.nioxplay</code>) by <strong>NIOX Play Technologies Pvt Ltd</strong>.
            </p>
          </div>
        </div>

        <!-- Data Deletion Policy Summary -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
            <h2 class="text-xs font-black uppercase tracking-wider text-blue-300">Data Permanently Deleted</h2>
            <ul class="text-xs text-slate-300 space-y-1.5 list-disc list-inside">
              <li>Account profile (name, mobile number, email, avatar)</li>
              <li>Watchlist, watch history &amp; playback preferences</li>
              <li>Active device tokens &amp; SSO sessions</li>
              <li>NioxCoins reward ledger &amp; promotional entries</li>
            </ul>
          </div>
          <div class="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
            <h2 class="text-xs font-black uppercase tracking-wider text-amber-300">Retention &amp; In-App Option</h2>
            <ul class="text-xs text-slate-300 space-y-1.5 list-disc list-inside">
              <li>Deletion is processed immediately upon OTP verification.</li>
              <li>Anonymized tax/billing or anti-fraud audit logs may be kept up to 90 days where legally required.</li>
              <li>Inside the Android app: open <strong>My Space → Danger Zone → Delete Account</strong>.</li>
            </ul>
          </div>
        </div>

        <!-- Web Deletion Request Form -->
        <div v-if="step === 3" class="p-6 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-3">
          <CheckCircle2 class="w-10 h-10 text-emerald-400 mx-auto" />
          <h2 class="text-lg font-extrabold text-white">Account Permanently Deleted</h2>
          <p class="text-xs text-emerald-200 max-w-md mx-auto">{{ statusMsg }}</p>
          <button
            type="button"
            @click="router.push('/')"
            class="mt-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold"
          >
            Return to Home
          </button>
        </div>

        <div v-else class="p-5 rounded-xl bg-slate-950/70 border border-white/10 space-y-4">
          <div class="flex items-center gap-2">
            <ShieldAlert class="w-4 h-4 text-red-400" />
            <h2 class="text-sm font-extrabold">Request Web Account Deletion via SMS OTP</h2>
          </div>

          <div v-if="errorMsg" class="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-200">
            {{ errorMsg }}
          </div>
          <div v-if="statusMsg" class="p-3 rounded-lg bg-blue-500/15 border border-blue-500/30 text-xs text-blue-200">
            {{ statusMsg }}
          </div>

          <div v-if="step === 1" class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1.5">Registered Mobile Number (+91)</label>
              <div class="flex items-center rounded-xl bg-slate-900 border border-white/10 px-3">
                <Smartphone class="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                <span class="text-xs text-slate-400 mr-2">+91</span>
                <input
                  v-model="phone"
                  type="tel"
                  maxlength="10"
                  placeholder="Enter 10-digit mobile number"
                  class="w-full py-2.5 bg-transparent text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            <label class="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input v-model="understood" type="checkbox" class="mt-0.5 rounded border-white/20 bg-slate-900 text-red-500" />
              <span>I understand that deleting my NioxPlay account permanently erases my profile, watchlist, and NioxCoins balance and cannot be undone.</span>
            </label>

            <button
              type="button"
              :disabled="isSending"
              @click="sendDeletionOtp"
              class="w-full sm:w-auto px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-extrabold transition"
            >
              {{ isSending ? 'Sending Verification OTP...' : 'Send Deletion Verification OTP' }}
            </button>
          </div>

          <div v-else-if="step === 2" class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-slate-300 mb-1.5">Enter SMS Verification OTP</label>
              <div class="flex items-center rounded-xl bg-slate-900 border border-white/10 px-3">
                <Lock class="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                <input
                  v-model="otp"
                  type="text"
                  maxlength="8"
                  placeholder="Enter OTP code"
                  class="w-full py-2.5 bg-transparent text-sm text-white tracking-widest focus:outline-none"
                />
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-3">
              <button
                type="button"
                :disabled="isDeleting"
                @click="confirmDeletion"
                class="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-xs font-extrabold transition"
              >
                {{ isDeleting ? 'Deleting Account...' : 'Permanently Delete Account' }}
              </button>

              <button
                type="button"
                :disabled="resendTimer > 0 || isSending"
                @click="sendDeletionOtp"
                class="px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 disabled:opacity-50"
              >
                {{ resendTimer > 0 ? `Resend OTP (${resendTimer}s)` : 'Resend OTP' }}
              </button>

              <button
                type="button"
                @click="step = 1; otp = ''"
                class="text-xs text-slate-400 hover:text-white"
              >
                Change Number
              </button>
            </div>
          </div>
        </div>

        <div class="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span class="flex items-center gap-1.5">
            <Mail class="w-3.5 h-3.5 text-blue-400" />
            <span>Need help? Email <a href="mailto:support@nioxplay.com" class="text-blue-400 underline">support@nioxplay.com</a></span>
          </span>
          <router-link to="/privacy-policy" class="text-slate-300 hover:text-white underline">Privacy Policy</router-link>
        </div>
      </div>
    </div>
  </div>
</template>
