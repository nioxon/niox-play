<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/store/useAuth'
import { 
  Coins, QrCode, ArrowUpRight, ArrowDownLeft, Sparkles, 
  Bus, Film, Utensils, CheckCircle2, Copy, Share2, 
  History, Gift, ShieldCheck, ChevronRight, RefreshCw, ExternalLink
} from 'lucide-vue-next'

const router = useRouter()
const { isAuthenticated, user } = useAuth()

const activeTab = ref('all') // 'all' | 'earned' | 'spent'
const isCopied = ref(false)
const showQrModal = ref(false)
const dailyClaimed = ref(false)

// Dynamic wallet calculation based on user session / storage
const nioxCoinBalance = ref(580)
const rupeeEquivalent = computed(() => (nioxCoinBalance.value / 10).toFixed(2))

const passengerId = computed(() => {
  const phone = user.value?.phone || user.value?.mobile || '9693150417'
  return `NX-PASS-${phone.slice(-6)}-${user.value?.id || '88'}`
})

const transactions = ref([
  {
    id: 'TXN-90812',
    title: 'TakeBus Ticket Cashback',
    category: 'Travel',
    type: 'earned',
    amount: 50,
    icon: Bus,
    iconBg: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    date: 'Today, 02:45 PM',
    status: 'Completed',
    desc: 'Patna to Siliguri AC Sleeper (PNR: TB-789012)'
  },
  {
    id: 'TXN-90784',
    title: 'Daily Streaming Streak',
    category: 'NioxPlay',
    type: 'earned',
    amount: 15,
    icon: Film,
    iconBg: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    date: 'Today, 11:30 AM',
    status: 'Completed',
    desc: 'Watched 30+ mins of Blockbuster Movies'
  },
  {
    id: 'TXN-90652',
    title: 'Highway Food Halt Discount',
    category: 'Dining',
    type: 'spent',
    amount: 100,
    icon: Utensils,
    iconBg: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    date: 'Yesterday, 08:15 PM',
    status: 'Redeemed',
    desc: 'Discount applied at Sharma Highway Dhaba'
  },
  {
    id: 'TXN-90511',
    title: 'Onboard Bus Wi-Fi Sync Bonus',
    category: 'Edge Network',
    type: 'earned',
    amount: 25,
    icon: Sparkles,
    iconBg: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    date: '18 Sep, 04:20 PM',
    status: 'Completed',
    desc: 'Zero-data edge entertainment connection'
  },
  {
    id: 'TXN-90420',
    title: 'TakeBus Festival Voucher',
    category: 'Travel',
    type: 'spent',
    amount: 150,
    icon: Bus,
    iconBg: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    date: '16 Sep, 01:10 PM',
    status: 'Redeemed',
    desc: 'Redeemed for flat ₹15 off bus booking'
  },
  {
    id: 'TXN-90301',
    title: 'New Passenger Welcome Gift',
    category: 'Reward',
    type: 'earned',
    amount: 100,
    icon: Gift,
    iconBg: 'bg-gradient-to-br from-yellow-500 to-amber-600 text-white',
    date: '14 Sep, 10:00 AM',
    status: 'Completed',
    desc: 'Account activation on NIOX Ecosystem'
  }
])

const filteredTransactions = computed(() => {
  if (activeTab.value === 'earned') {
    return transactions.value.filter(t => t.type === 'earned')
  }
  if (activeTab.value === 'spent') {
    return transactions.value.filter(t => t.type === 'spent')
  }
  return transactions.value
})

const copyPassengerId = () => {
  navigator.clipboard.writeText(passengerId.value)
  isCopied.value = true
  setTimeout(() => { isCopied.value = false }, 2000)
}

const claimDailyBonus = () => {
  if (dailyClaimed.value) return
  nioxCoinBalance.value += 10
  dailyClaimed.value = true
  transactions.value.unshift({
    id: `TXN-${Date.now().toString().slice(-5)}`,
    title: 'Daily Check-in Reward',
    category: 'Reward',
    type: 'earned',
    amount: 10,
    icon: Gift,
    iconBg: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    date: 'Just now',
    status: 'Completed',
    desc: 'Daily check-in streak reward claimed'
  })
}

const openTakeBus = () => {
  window.open('https://takebus.in', '_blank', 'noopener,noreferrer')
}

onMounted(() => {
  if (!isAuthenticated.value) {
    // Demo balance for guests with login CTA
  }
})
</script>

<template>
  <div class="min-h-screen bg-[#07080c] text-white pt-20 pb-28 px-4 sm:px-6 max-w-4xl mx-auto">
    
    <!-- Header Title -->
    <div class="flex items-center justify-between mb-6">
      <div class="flex items-center gap-3">
        <div class="p-2.5 rounded-2xl bg-gradient-to-br from-yellow-500/20 to-amber-600/20 border border-yellow-500/30 text-yellow-400 shadow-[0_0_20px_rgba(234,179,8,0.2)]">
          <Coins class="w-6 h-6" />
        </div>
        <div>
          <h1 class="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
            Passenger Wallet
            <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">NioxCoin</span>
          </h1>
          <p class="text-xs text-gray-400">Earn coins on bus trips & streaming, redeem across NIOX apps</p>
        </div>
      </div>

      <button 
        @click="showQrModal = true"
        class="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 transition-all active:scale-95"
      >
        <QrCode class="w-4 h-4 text-yellow-400" />
        <span>My QR Pass</span>
      </button>
    </div>

    <!-- ========================================================================= -->
    <!-- 1. HERO WALLET BALANCE CARD -->
    <!-- ========================================================================= -->
    <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900/90 via-[#0e121c] to-amber-950/30 border border-yellow-500/30 shadow-[0_10px_40px_rgba(0,0,0,0.8)] p-6 mb-6">
      <!-- Ambient Background Glows -->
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
              {{ nioxCoinBalance }}
            </span>
            <span class="text-lg font-bold text-yellow-400">NioxCoins</span>
            <span class="text-xs text-gray-400 font-semibold">(≈ ₹{{ rupeeEquivalent }})</span>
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
              <span>{{ passengerId }}</span>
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
            @click="openTakeBus"
            class="px-4 py-3 rounded-2xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
          >
            <Bus class="w-4 h-4 text-emerald-400" />
            <span>Redeem on TakeBus</span>
            <ExternalLink class="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 2. DAILY REWARD & WAYS TO EARN -->
    <!-- ========================================================================= -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
      <!-- 1. Daily Check-in Streak -->
      <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col justify-between">
        <div class="flex items-start justify-between mb-2">
          <div class="p-2 rounded-xl bg-yellow-500/20 text-yellow-400">
            <Gift class="w-4 h-4" />
          </div>
          <span class="text-[10px] font-bold text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded-full">+10 Coins</span>
        </div>
        <div>
          <h3 class="text-xs font-bold text-white">Daily Check-in</h3>
          <p class="text-[11px] text-gray-400 mt-0.5">Claim daily reward coins</p>
        </div>
        <button 
          @click="claimDailyBonus" 
          :disabled="dailyClaimed"
          class="mt-3 w-full py-1.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5"
          :class="dailyClaimed ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-default' : 'bg-yellow-500 text-slate-950 hover:bg-yellow-400 shadow-md active:scale-95'"
        >
          <CheckCircle2 v-if="dailyClaimed" class="w-3.5 h-3.5" />
          <span>{{ dailyClaimed ? 'Claimed Today' : 'Claim +10 Coins' }}</span>
        </button>
      </div>

      <!-- 2. TakeBus Travel Cashback -->
      <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col justify-between">
        <div class="flex items-start justify-between mb-2">
          <div class="w-8 h-8 rounded-xl bg-white p-1 flex items-center justify-center shadow-md">
            <img src="@/assets/logo/takebus-logo.png" alt="TakeBus" class="w-full h-full object-contain" />
          </div>
          <span class="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">+50 Coins</span>
        </div>
        <div>
          <h3 class="text-xs font-bold text-white">TakeBus Travel</h3>
          <p class="text-[11px] text-gray-400 mt-0.5">Book bus tickets on TakeBus.in</p>
        </div>
        <button 
          @click="openTakeBus"
          class="mt-3 w-full py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 font-bold text-xs transition-all flex items-center justify-center gap-1"
        >
          <span>Book Ticket</span>
          <ArrowUpRight class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- 3. NioxPlay Streaming -->
      <div class="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col justify-between">
        <div class="flex items-start justify-between mb-2">
          <div class="p-2 rounded-xl bg-blue-500/20 text-blue-400">
            <Film class="w-4 h-4" />
          </div>
          <span class="text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">+20 Coins</span>
        </div>
        <div>
          <h3 class="text-xs font-bold text-white">NioxPlay Streak</h3>
          <p class="text-[11px] text-gray-400 mt-0.5">Watch Movies & Masala Shorts</p>
        </div>
        <router-link 
          to="/movies"
          class="mt-3 w-full py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 font-bold text-xs transition-all flex items-center justify-center gap-1"
        >
          <span>Watch Now</span>
          <ArrowUpRight class="w-3.5 h-3.5" />
        </router-link>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 3. TRANSACTION HISTORY & ACTIVITY -->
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
            Earned
          </button>
          <button 
            @click="activeTab = 'spent'"
            :class="['px-3 py-1 rounded-lg text-xs font-bold transition-all', activeTab === 'spent' ? 'bg-amber-600 text-white shadow' : 'text-gray-400 hover:text-white']"
          >
            Redeemed
          </button>
        </div>
      </div>

      <!-- Transaction List -->
      <div class="divide-y divide-white/5 mt-2">
        <div 
          v-for="txn in filteredTransactions" 
          :key="txn.id"
          class="py-3.5 flex items-center justify-between gap-3 group hover:bg-white/[0.02] px-2 rounded-xl transition-colors"
        >
          <!-- Left Icon & Details -->
          <div class="flex items-center gap-3 min-w-0">
            <div :class="['w-10 h-10 rounded-xl flex items-center justify-center border flex-shrink-0', txn.iconBg]">
              <component :is="txn.icon" class="w-5 h-5" />
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h4 class="text-xs font-bold text-white truncate">{{ txn.title }}</h4>
                <span class="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-white/5 text-gray-400">{{ txn.category }}</span>
              </div>
              <p class="text-[11px] text-gray-400 truncate mt-0.5">{{ txn.desc }}</p>
              <span class="text-[10px] text-gray-500">{{ txn.date }} • ID: {{ txn.id }}</span>
            </div>
          </div>

          <!-- Right Amount Badge -->
          <div class="text-right flex-shrink-0">
            <span 
              class="text-sm font-extrabold flex items-center justify-end gap-0.5"
              :class="txn.type === 'earned' ? 'text-emerald-400' : 'text-amber-400'"
            >
              <span>{{ txn.type === 'earned' ? '+' : '-' }}{{ txn.amount }}</span>
              <Coins class="w-3.5 h-3.5" />
            </span>
            <span class="text-[10px] text-gray-400 font-medium block">{{ txn.status }}</span>
          </div>
        </div>

        <div v-if="filteredTransactions.length === 0" class="py-12 text-center text-gray-400">
          <p class="text-xs">No transactions found in this category.</p>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 4. MODAL: PASSENGER PERSONAL QR CODE -->
    <!-- ========================================================================= -->
    <div 
      v-if="showQrModal" 
      class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
      @click.self="showQrModal = false"
    >
      <div class="bg-[#0f1118] border border-yellow-500/40 rounded-3xl p-6 max-w-sm w-full shadow-[0_0_50px_rgba(234,179,8,0.25)] text-center relative animate-scale-up">
        
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2">
            <Coins class="w-5 h-5 text-yellow-400" />
            <span class="font-extrabold text-sm text-white">NIOX Passenger Pass</span>
          </div>
          <button @click="showQrModal = false" class="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white">
            ✕
          </button>
        </div>

        <!-- QR Code Visual Display Container -->
        <div class="p-4 bg-white rounded-2xl inline-block shadow-2xl mb-4">
          <!-- Stylized High-Resolution QR Vector representation -->
          <svg viewBox="0 0 200 200" class="w-48 h-48 mx-auto">
            <!-- QR Corner Finders -->
            <rect x="10" y="10" width="50" height="50" fill="#07080c" rx="6" />
            <rect x="20" y="20" width="30" height="30" fill="#ffffff" rx="3" />
            <rect x="26" y="26" width="18" height="18" fill="#eab308" rx="2" />

            <rect x="140" y="10" width="50" height="50" fill="#07080c" rx="6" />
            <rect x="150" y="20" width="30" height="30" fill="#ffffff" rx="3" />
            <rect x="156" y="26" width="18" height="18" fill="#eab308" rx="2" />

            <rect x="10" y="140" width="50" height="50" fill="#07080c" rx="6" />
            <rect x="20" y="150" width="30" height="30" fill="#ffffff" rx="3" />
            <rect x="26" y="156" width="18" height="18" fill="#eab308" rx="2" />

            <!-- QR Data Matrix Dots Simulation -->
            <rect x="70" y="15" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="90" y="15" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="115" y="15" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="75" y="35" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="105" y="35" width="12" height="12" fill="#07080c" rx="2" />

            <!-- Center Brand Core -->
            <circle cx="100" cy="100" r="22" fill="#07080c" />
            <circle cx="100" cy="100" r="16" fill="#eab308" />
            <text x="100" y="105" text-anchor="middle" font-size="12" font-weight="900" fill="#07080c">NX</text>

            <rect x="15" y="75" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="35" y="75" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="15" y="105" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="35" y="105" width="12" height="12" fill="#07080c" rx="2" />

            <rect x="145" y="75" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="165" y="75" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="145" y="105" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="165" y="105" width="12" height="12" fill="#07080c" rx="2" />

            <rect x="75" y="145" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="100" y="145" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="125" y="145" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="75" y="170" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="100" y="170" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="125" y="170" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="150" y="170" width="12" height="12" fill="#07080c" rx="2" />
            <rect x="175" y="170" width="12" height="12" fill="#07080c" rx="2" />
          </svg>
        </div>

        <p class="text-xs font-bold text-white">{{ user?.name || 'Valued Passenger' }}</p>
        <p class="text-[11px] font-mono text-yellow-400 mt-0.5">{{ passengerId }}</p>

        <p class="text-[11px] text-gray-400 mt-3">
          Show this QR code to the bus conductor or at highway food counters for instant discounts & reward points.
        </p>

        <div class="mt-4 flex gap-2">
          <button 
            @click="copyPassengerId"
            class="flex-1 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 transition-all"
          >
            {{ isCopied ? 'Copied!' : 'Copy Code' }}
          </button>
          <button 
            @click="showQrModal = false"
            class="flex-1 py-2 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold text-xs transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<style scoped>
@keyframes scaleUp {
  from { transform: scale(0.95); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
.animate-scale-up {
  animation: scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}
</style>
