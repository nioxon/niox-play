<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/store/useAuth'
import { useWallet } from '@/store/useWallet'
import { connectionState } from '@/store/api'
import ServiceActivationModal from '@/components/modals/ServiceActivationModal.vue'
import { 
  Coins, QrCode, ArrowUpRight, ArrowDownLeft, Sparkles, 
  Bus, Film, Utensils, CheckCircle2, Copy, Share2, 
  History, Gift, ShieldCheck, ChevronRight, RefreshCw, ExternalLink,
  PieChart, Wifi, Radio, Flame, Award, TrendingUp, TrendingDown,
  Briefcase, Video
} from 'lucide-vue-next'

const router = useRouter()
const { isAuthenticated, user } = useAuth()
const wallet = useWallet()

const activeTab = ref('all') // 'all' | 'earned' | 'spent'
const isCopied = ref(false)
const showQrModal = ref(false)
const showActivationModal = ref(false)
const activationType = ref('creator')

const pieColors = {
  'Travel': '#10b981',        // emerald
  'NioxPlay': '#3b82f6',      // blue
  'Dining': '#f59e0b',        // amber
  'Edge Network': '#8b5cf6',  // purple
  'Reward': '#eab308',        // yellow
  'Ad Profit Share': '#ec4899' // pink
}

// Generate SVG Donut slices
const donutSegments = computed(() => {
  const breakdown = wallet.categoryBreakdown.value || []
  let cumulativePercent = 0
  const radius = 38
  const circumference = 2 * Math.PI * radius // ~238.76

  return breakdown.map(item => {
    const strokeDasharray = `${(item.percentage * circumference) / 100} ${circumference}`
    const strokeDashoffset = -((cumulativePercent * circumference) / 100)
    cumulativePercent += item.percentage
    return {
      ...item,
      color: pieColors[item.category] || '#64748b',
      strokeDasharray,
      strokeDashoffset
    }
  })
})

const filteredTransactions = computed(() => {
  const txns = wallet.transactions.value || []
  if (activeTab.value === 'earned') {
    return txns.filter(t => t.type === 'earned')
  }
  if (activeTab.value === 'spent') {
    return txns.filter(t => t.type === 'spent')
  }
  return txns
})

const copyPassengerId = () => {
  navigator.clipboard.writeText(wallet.passengerId.value)
  isCopied.value = true
  setTimeout(() => { isCopied.value = false }, 2000)
}

const handleClaimDaily = async () => {
  const res = await wallet.claimDailyBonus()
  if (res?.message) {
    // claimed
  }
}

const openTakeBusSso = async () => {
  const phone = user.value?.phone || user.value?.mobile || ''
  if (!phone) {
    window.open('https://takebus.in', '_blank', 'noopener,noreferrer')
    return
  }

  const newTab = window.open('', '_blank')
  try {
    const res = await axios.post('https://master-api.nioxon.cloud/api/v1/auth/sso/token', {
      mobile: phone,
      target_app: 'takebus',
      name: user.value?.name,
      email: user.value?.email
    }, { timeout: 5000 })

    if (res.data?.success && res.data?.token) {
      const ssoUrl = `https://takebus.in/?sso_token=${encodeURIComponent(res.data.token)}&phone=${encodeURIComponent(phone)}`
      if (newTab) newTab.location.href = ssoUrl
      else window.open(ssoUrl, '_blank', 'noopener,noreferrer')
      return
    }
  } catch (err) {
    console.warn('SSO token acquisition failed:', err)
  }

  if (newTab) newTab.location.href = 'https://takebus.in'
  else window.open('https://takebus.in', '_blank', 'noopener,noreferrer')
}

const openActivation = (type) => {
  activationType.value = type
  showActivationModal.value = true
}

onMounted(async () => {
  if (isAuthenticated.value) {
    await wallet.fetchWallet()
  }
})
</script>

<template>
  <div 
    class="min-h-screen bg-[#07080c] text-white pb-28 px-4 sm:px-6 max-w-4xl mx-auto"
    :style="{ paddingTop: 'max(88px, calc(72px + env(safe-area-inset-top, 0px)))' }"
  >
    
    <!-- Header Title & Connectivity Pill -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div class="flex items-center gap-3">
        <div class="p-2.5 rounded-2xl bg-gradient-to-br from-yellow-500/20 to-amber-600/20 border border-yellow-500/30 text-yellow-400 shadow-[0_0_20px_rgba(234,179,8,0.2)]">
          <Coins class="w-6 h-6" />
        </div>
        <div>
          <h1 class="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
            NX-Wallet
            <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">NioxCoin</span>
          </h1>
          <p class="text-xs text-gray-400">Earn coins on bus trips, ads & streaming. Redeem across NIOX apps.</p>
        </div>
      </div>

      <!-- Sync Status & QR Button -->
      <div class="flex items-center gap-2">
        <div 
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold"
          :class="connectionState.isLocalBus ? 'bg-purple-500/15 border-purple-500/30 text-purple-300' : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'"
        >
          <Wifi v-if="connectionState.isLocalBus" class="w-3.5 h-3.5" />
          <Radio v-else class="w-3.5 h-3.5 animate-pulse" />
          <span>{{ connectionState.isLocalBus ? 'In-Bus Edge Offline Sync' : 'Cloud Master Synced' }}</span>
        </div>

        <button 
          @click="showQrModal = true"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 transition-all active:scale-95"
        >
          <QrCode class="w-4 h-4 text-yellow-400" />
          <span class="hidden sm:inline">My QR Pass</span>
        </button>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 1. HERO WALLET BALANCE CARD -->
    <!-- ========================================================================= -->
    <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900/90 via-[#0e121c] to-amber-950/30 border border-yellow-500/30 shadow-[0_10px_40px_rgba(0,0,0,0.8)] p-6 mb-6">
      <div class="absolute -top-12 -right-12 w-48 h-48 bg-yellow-500/15 rounded-full blur-3xl pointer-events-none"></div>
      <div class="absolute -bottom-12 -left-12 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div class="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <!-- Balance Info -->
        <div>
          <div class="flex items-center gap-2 text-xs font-extrabold text-yellow-400/90 uppercase tracking-wider mb-1">
            <Coins class="w-4 h-4" />
            <span>Available Balance</span>
          </div>
          <div class="flex items-baseline gap-3">
            <span class="text-4xl sm:text-5xl font-black tracking-tight text-white drop-shadow-[0_2px_10px_rgba(234,179,8,0.3)]">
              {{ wallet.nioxCoinBalance.value }}
            </span>
            <span class="text-lg font-bold text-yellow-400">NioxCoins</span>
            <span class="text-xs text-gray-400 font-semibold">(≈ ₹{{ wallet.rupeeEquivalent.value }})</span>
          </div>

          <!-- Passenger Tier & ID -->
          <div class="mt-4 flex flex-wrap items-center gap-2 text-xs text-gray-300">
            <span class="px-2.5 py-1 rounded-full bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border border-yellow-500/30 text-yellow-300 font-bold flex items-center gap-1">
              <ShieldCheck class="w-3.5 h-3.5 text-yellow-400" />
              Gold Passenger Tier
            </span>
            
            <button 
              @click="copyPassengerId"
              class="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 font-mono text-[11px] flex items-center gap-1.5 transition-all"
            >
              <span>{{ wallet.passengerId.value }}</span>
              <Copy class="w-3 h-3 text-gray-400" />
              <span v-if="isCopied" class="text-emerald-400 text-[10px]">Copied!</span>
            </button>
          </div>
        </div>

        <!-- Quick Actions -->
        <div class="flex flex-col sm:flex-row gap-2.5">
          <button 
            @click="showQrModal = true"
            class="px-4 py-3 rounded-2xl bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-slate-950 font-black text-xs tracking-wider shadow-[0_0_25px_rgba(234,179,8,0.4)] flex items-center justify-center gap-2 active:scale-95 transition-all"
          >
            <QrCode class="w-4 h-4" />
            <span>Show QR Code</span>
          </button>

          <button 
            @click="openTakeBusSso"
            class="px-4 py-3 rounded-2xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
          >
            <Bus class="w-4 h-4 text-emerald-400" />
            <span>TakeBus Instant SSO</span>
            <ExternalLink class="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 2. DAILY CHECK-IN STREAK (7-DAY PROGRESSION) -->
    <!-- ========================================================================= -->
    <div class="rounded-3xl bg-gradient-to-r from-slate-900/80 to-[#121624] border border-white/10 p-5 mb-6 shadow-xl">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div class="flex items-center gap-2.5">
          <div class="p-2 rounded-xl bg-yellow-500/20 text-yellow-400">
            <Flame class="w-5 h-5 text-amber-400 animate-pulse" />
          </div>
          <div>
            <h3 class="text-sm font-black text-white flex items-center gap-2">
              7-Day Daily Claim Streak
              <span class="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30">
                Day {{ wallet.streakDay.value }}/7
              </span>
            </h3>
            <p class="text-xs text-slate-400">Claim consecutive days to maximize NioxCoin bonuses</p>
          </div>
        </div>

        <button 
          @click="handleClaimDaily"
          :disabled="wallet.isClaimedToday.value"
          class="px-5 py-2.5 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-2 shadow-md"
          :class="wallet.isClaimedToday.value 
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default' 
            : 'bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-400 hover:to-amber-400 text-slate-950 shadow-yellow-500/20 active:scale-95'"
        >
          <CheckCircle2 v-if="wallet.isClaimedToday.value" class="w-4 h-4 text-emerald-400" />
          <Gift v-else class="w-4 h-4" />
          <span>{{ wallet.isClaimedToday.value ? 'Claimed Today' : `Claim Day ${wallet.streakDay.value} Bonus` }}</span>
        </button>
      </div>

      <!-- 7 Days Progression Strip -->
      <div class="grid grid-cols-7 gap-1.5 sm:gap-2 pt-2">
        <div 
          v-for="day in 7" 
          :key="day"
          class="p-2 sm:p-2.5 rounded-2xl border text-center flex flex-col items-center justify-between transition-all"
          :class="day < wallet.streakDay.value 
            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' 
            : (day === wallet.streakDay.value 
                ? (wallet.isClaimedToday.value ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 ring-2 ring-emerald-500/30' : 'bg-yellow-500/20 border-yellow-500/40 text-yellow-300 ring-2 ring-yellow-500/30 animate-pulse') 
                : 'bg-white/[0.02] border-white/10 text-slate-500')"
        >
          <span class="text-[10px] font-extrabold uppercase">Day {{ day }}</span>
          <div class="my-1 text-sm">
            <span v-if="day < wallet.streakDay.value">✓</span>
            <span v-else-if="day === 7">👑</span>
            <span v-else>🎁</span>
          </div>
          <span class="text-[10px] font-bold">+{{ 10 + (day - 1) * 2 }}</span>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 3. PIE CHART OF WALLET CATEGORY % BREAKDOWN -->
    <!-- ========================================================================= -->
    <div class="grid grid-cols-1 md:grid-cols-12 gap-5 mb-6">
      
      <!-- Pie Chart Card -->
      <div class="md:col-span-6 rounded-3xl bg-white/[0.03] border border-white/10 p-5 shadow-xl flex flex-col justify-between">
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2">
            <PieChart class="w-4 h-4 text-yellow-400" />
            <h3 class="text-sm font-extrabold text-white">Wallet Category Breakdown</h3>
          </div>
          <span class="text-[10px] font-bold text-slate-400">100% Real API</span>
        </div>

        <div class="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto py-2">
          <!-- SVG Interactive Donut Chart -->
          <div class="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <svg class="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="transparent"
                stroke="#1f2937"
                stroke-width="12"
              />
              <circle
                v-for="seg in donutSegments"
                :key="seg.category"
                cx="50"
                cy="50"
                r="38"
                fill="transparent"
                :stroke="seg.color"
                stroke-width="12"
                :stroke-dasharray="seg.strokeDasharray"
                :stroke-dashoffset="seg.strokeDashoffset"
                stroke-linecap="round"
                class="transition-all duration-700"
              />
            </svg>
            <div class="absolute flex flex-col items-center justify-center text-center">
              <span class="text-xs font-bold text-slate-400">Total</span>
              <span class="text-base font-black text-white">{{ wallet.nioxCoinBalance.value }}</span>
            </div>
          </div>

          <!-- Category Legend with % -->
          <div class="flex flex-col gap-1.5 w-full text-xs">
            <div v-if="!wallet.categoryBreakdown.value || wallet.categoryBreakdown.value.length === 0" class="text-xs text-slate-500 text-center py-4">
              No category activity yet
            </div>
            <div 
              v-else
              v-for="item in wallet.categoryBreakdown.value" 
              :key="item.category"
              class="flex items-center justify-between p-1.5 rounded-lg bg-white/[0.02]"
            >
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: pieColors[item.category] || '#94a3b8' }"></span>
                <span class="text-slate-300 font-semibold">{{ item.category }}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="font-mono text-slate-400">{{ item.amount }} NC</span>
                <span class="font-extrabold text-white w-10 text-right">{{ item.percentage }}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Google-Style Ecosystem Hub Card (Creator Studio & Advertiser Console) -->
      <div class="md:col-span-6 rounded-3xl bg-white/[0.03] border border-white/10 p-5 shadow-xl flex flex-col justify-between">
        <div>
          <div class="flex items-center gap-2 mb-2">
            <Sparkles class="w-4 h-4 text-purple-400" />
            <h3 class="text-sm font-extrabold text-white">NIOX Ecosystem Services</h3>
          </div>
          <p class="text-xs text-slate-400 mb-4">
            Activate professional creator & advertiser tools directly with your passenger account.
          </p>
        </div>

        <div class="space-y-3">
          <!-- 1. Creator Studio -->
          <div class="p-3.5 rounded-2xl bg-purple-950/20 border border-purple-500/30 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="p-2 rounded-xl bg-purple-500/20 text-purple-400">
                <Video class="w-4 h-4" />
              </div>
              <div>
                <div class="text-xs font-bold text-white">Creator Studio</div>
                <div class="text-[11px] text-purple-300/80">Monetize videos & shorts</div>
              </div>
            </div>
            <button 
              @click="openActivation('creator')"
              class="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1 transition-all"
            >
              <span>Activate</span>
              <ArrowUpRight class="w-3.5 h-3.5" />
            </button>
          </div>

          <!-- 2. Advertiser Console -->
          <div class="p-3.5 rounded-2xl bg-blue-950/20 border border-blue-500/30 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="p-2 rounded-xl bg-blue-500/20 text-blue-400">
                <Briefcase class="w-4 h-4" />
              </div>
              <div>
                <div class="text-xs font-bold text-white">Advertiser Console</div>
                <div class="text-[11px] text-blue-300/80">Run in-bus & mobile campaigns</div>
              </div>
            </div>
            <button 
              @click="openActivation('advertiser')"
              class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 transition-all"
            >
              <span>Activate</span>
              <ArrowUpRight class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div class="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
          <span>Ad Watch Profit Share:</span>
          <span class="font-bold text-yellow-300">+5 to +10 NC per ad</span>
        </div>
      </div>

    </div>

    <!-- ========================================================================= -->
    <!-- 4. TRANSACTION HISTORY & ACTIVITY -->
    <!-- ========================================================================= -->
    <div class="rounded-3xl bg-white/[0.03] border border-white/10 p-5 shadow-xl">
      <!-- Section Header & Filter Tabs -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div class="flex items-center gap-2">
          <History class="w-4 h-4 text-yellow-400" />
          <h2 class="text-sm font-extrabold text-white">Wallet Transaction History</h2>
        </div>

        <!-- Filter Tabs -->
        <div class="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
          <button 
            @click="activeTab = 'all'"
            :class="['px-3 py-1 rounded-lg text-xs font-bold transition-all', activeTab === 'all' ? 'bg-yellow-500 text-slate-950 shadow' : 'text-gray-400 hover:text-white']"
          >
            All
          </button>
          <button 
            @click="activeTab = 'earned'"
            :class="['px-3 py-1 rounded-lg text-xs font-bold transition-all', activeTab === 'earned' ? 'bg-emerald-600 text-white shadow' : 'text-gray-400 hover:text-white']"
          >
            Earned (Credit)
          </button>
          <button 
            @click="activeTab = 'spent'"
            :class="['px-3 py-1 rounded-lg text-xs font-bold transition-all', activeTab === 'spent' ? 'bg-amber-600 text-white shadow' : 'text-gray-400 hover:text-white']"
          >
            Redeemed (Debit)
          </button>
        </div>
      </div>

      <!-- Transaction List -->
      <div class="divide-y divide-white/5 mt-2">
        <div v-if="filteredTransactions.length === 0" class="py-12 text-center text-slate-500 text-xs font-medium">
          No transactions yet. Earn coins by watching videos, checking in daily, or booking bus trips!
        </div>
        <div 
          v-else
          v-for="txn in filteredTransactions" 
          :key="txn.id"
          class="py-3.5 flex items-center justify-between gap-3 group hover:bg-white/[0.02] px-2 rounded-xl transition-colors"
        >
          <!-- Left Icon & Details -->
          <div class="flex items-center gap-3 min-w-0">
            <div 
              class="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border"
              :class="txn.type === 'earned' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border-amber-500/30'"
            >
              <ArrowDownLeft v-if="txn.type === 'earned'" class="w-4 h-4" />
              <ArrowUpRight v-else class="w-4 h-4" />
            </div>

            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-xs font-bold text-white truncate">{{ txn.title }}</span>
                <span class="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-white/5 text-slate-300 uppercase tracking-wider">
                  {{ txn.category }}
                </span>
              </div>
              <p class="text-[11px] text-gray-400 truncate mt-0.5">{{ txn.desc }}</p>
            </div>
          </div>

          <!-- Right Amount & Date -->
          <div class="text-right shrink-0">
            <div 
              class="text-xs font-black"
              :class="txn.type === 'earned' ? 'text-emerald-400' : 'text-amber-400'"
            >
              {{ txn.type === 'earned' ? '+' : '-' }}{{ txn.amount }} Coins
            </div>
            <div class="text-[10px] text-gray-500 mt-0.5">{{ txn.date }}</div>
          </div>
        </div>
      </div>

    </div>

    <!-- QR Modal -->
    <div v-if="showQrModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="fixed inset-0 bg-black/80 backdrop-blur-md" @click="showQrModal = false"></div>
      <div class="relative z-10 w-full max-w-sm rounded-3xl bg-[#0e121c] border border-white/15 p-6 text-center shadow-2xl">
        <h3 class="text-lg font-black text-white mb-1">Passenger QR Pass</h3>
        <p class="text-xs text-slate-400 mb-4 font-mono">{{ wallet.passengerId.value }}</p>
        <div class="w-48 h-48 bg-white rounded-2xl p-3 mx-auto mb-4 flex items-center justify-center shadow-lg">
          <QrCode class="w-40 h-40 text-slate-900" />
        </div>
        <button 
          @click="showQrModal = false"
          class="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs"
        >
          Close Pass
        </button>
      </div>
    </div>

    <!-- Service Activation Modal -->
    <ServiceActivationModal 
      :is-open="showActivationModal"
      :service-type="activationType"
      @close="showActivationModal = false"
    />

  </div>
</template>
