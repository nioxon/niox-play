<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { TravelService } from '@/services/travel.service'
import { useToast } from '@/store/useToast'
import { 
  Coffee, Utensils, Star, MapPin, CheckCircle, 
  Coins, Sparkles, Plus, Minus, ShoppingBag, ArrowLeft 
} from 'lucide-vue-next'

const router = useRouter()
const { showToast } = useToast()

const restaurants = ref([])
const loading = ref(false)
const selectedRestaurant = ref(null)
const cart = ref([])
const userPoints = ref(450) // Loyalty points balance
const redeemPoints = ref(0)
const pointRate = ref(0.25) // 1 pt = ₹0.25

onMounted(async () => {
  loading.value = true
  try {
    restaurants.value = await TravelService.getFoodHalts()
    if (restaurants.value.length > 0) {
      selectedRestaurant.value = restaurants.value[0]
    }
  } catch (e) {
    showToast('Failed to load food halts', 'error')
  } finally {
    loading.value = false
  }
})

const addToCart = (item) => {
  const existing = cart.value.find(c => c.id === item.id)
  if (existing) {
    existing.qty++
  } else {
    cart.value.push({ ...item, qty: 1 })
  }
  showToast(`Added ${item.name} to halt order`, 'success')
}

const updateQty = (item, delta) => {
  const idx = cart.value.findIndex(c => c.id === item.id)
  if (idx > -1) {
    cart.value[idx].qty += delta
    if (cart.value[idx].qty <= 0) {
      cart.value.splice(idx, 1)
    }
  }
}

const cartSubtotal = computed(() => {
  return cart.value.reduce((sum, item) => sum + (item.price_full * item.qty), 0)
})

const discountFromPoints = computed(() => {
  return Math.min(cartSubtotal.value * 0.5, redeemPoints.value * pointRate.value)
})

const cartFinalTotal = computed(() => {
  return Math.max(0, cartSubtotal.value - discountFromPoints.value)
})

const placeHaltOrder = () => {
  if (cart.value.length === 0) {
    showToast('Your meal cart is empty', 'warning')
    return
  }
  showToast('🎉 Meal Pre-Order Confirmed! Your hot food will be ready on bus halt.', 'success')
  cart.value = []
  redeemPoints.value = 0
}
</script>

<script>
import { computed } from 'vue'
</script>

<template>
  <div class="min-h-screen bg-[#090a0f] text-white pt-16 md:pt-6 pb-24 px-4 md:px-8 max-w-6xl mx-auto">
    <!-- Top Back Navigation -->
    <div class="flex items-center justify-between mb-6">
      <button @click="router.push('/travel')" class="flex items-center gap-2 text-gray-400 hover:text-white text-xs font-bold transition-all">
        <ArrowLeft class="w-4 h-4" /> Back to Bus Travel
      </button>
      <div class="flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 text-xs font-bold">
        <Coins class="w-3.5 h-3.5 text-yellow-400" /> {{ userPoints }} Loyalty Coins
      </div>
    </div>

    <!-- Header Hero Banner -->
    <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-orange-950/60 via-amber-950/40 to-slate-900/90 border border-orange-500/20 p-6 md:p-8 mb-6 shadow-2xl backdrop-blur-xl">
      <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/20 border border-orange-400/30 text-orange-300 text-xs font-bold uppercase tracking-wider mb-2">
        <Coffee class="w-3.5 h-3.5 text-orange-400" /> Highway Food Stops & Meal Halts
      </div>
      <h1 class="text-2xl md:text-4xl font-black text-white">
        Pre-Order Fresh Food for Your <span class="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-300">TakeBus Halt</span>
      </h1>
      <p class="text-sm text-gray-400 mt-1 max-w-2xl">
        Skip long dhaba queues. Pre-order your hot meals, kulhad chai, and thali dishes before your bus arrives at the halt!
      </p>
    </div>

    <!-- Main Content Layout -->
    <div class="grid grid-cols-1 md:grid-cols-12 gap-6">
      <!-- Left: Restaurant Selector & Menu Browser -->
      <div class="md:col-span-8 space-y-6">
        <!-- Restaurant Cards -->
        <div class="space-y-4">
          <div 
            v-for="rest in restaurants" 
            :key="rest.id"
            @click="selectedRestaurant = rest"
            :class="[
              'rounded-3xl border p-5 cursor-pointer transition-all backdrop-blur-xl shadow-lg',
              selectedRestaurant?.id === rest.id 
                ? 'bg-slate-900 border-orange-500/50 shadow-orange-500/10' 
                : 'bg-slate-900/60 border-white/10 hover:border-white/20'
            ]"
          >
            <div class="flex flex-col sm:flex-row gap-4">
              <img :src="rest.cover_image" :alt="rest.name" class="w-full sm:w-32 h-24 object-cover rounded-2xl flex-shrink-0" />
              <div class="flex-grow">
                <div class="flex items-center justify-between">
                  <h3 class="text-lg font-bold text-white">{{ rest.name }}</h3>
                  <span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center gap-1">
                    <Star class="w-3 h-3 fill-emerald-400 text-emerald-400" /> {{ rest.rating }}
                  </span>
                </div>
                <p class="text-xs text-gray-400 flex items-center gap-1.5 mt-1">
                  <MapPin class="w-3.5 h-3.5 text-orange-400" /> {{ rest.address }}
                </p>
                <div class="flex flex-wrap gap-2 mt-2">
                  <span v-for="(am, i) in rest.amenities" :key="i" class="text-[10px] text-gray-300 bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
                    ✓ {{ am }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Digital Menu Items -->
        <div v-if="selectedRestaurant" class="bg-slate-900/80 border border-white/10 rounded-3xl p-6 shadow-xl backdrop-blur-xl">
          <h3 class="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Utensils class="w-5 h-5 text-orange-400" /> {{ selectedRestaurant.name }} — Menu
          </h3>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div 
              v-for="item in selectedRestaurant.menu_items" 
              :key="item.id"
              class="bg-slate-950/70 border border-white/5 rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-white/10 transition-all"
            >
              <div>
                <div class="flex items-center gap-1.5">
                  <div :class="['w-2.5 h-2.5 rounded-full', item.is_veg ? 'bg-emerald-500' : 'bg-red-500']"></div>
                  <span class="font-bold text-white text-xs">{{ item.name }}</span>
                </div>
                <span class="text-[11px] text-gray-400 block mt-0.5">{{ item.category }}</span>
                <span class="text-sm font-black text-emerald-400 mt-1 block">₹{{ item.price_full }}</span>
              </div>

              <button 
                @click="addToCart(item)"
                class="px-3.5 py-1.5 bg-orange-600/20 hover:bg-orange-600/40 border border-orange-500/30 text-orange-300 text-xs font-bold rounded-xl transition-all flex items-center gap-1"
              >
                <Plus class="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Halt Pre-Order Cart & Points -->
      <div class="md:col-span-4 space-y-4">
        <div class="bg-slate-900/90 border border-white/10 rounded-3xl p-5 shadow-2xl backdrop-blur-xl sticky top-20">
          <h3 class="text-base font-bold text-white mb-4 flex items-center gap-2">
            <ShoppingBag class="w-5 h-5 text-orange-400" /> Bus Halt Order ({{ cart.length }})
          </h3>

          <!-- Empty Cart -->
          <div v-if="cart.length === 0" class="text-center py-8 text-gray-500 text-xs">
            <Utensils class="w-10 h-10 text-gray-700 mx-auto mb-2" />
            Your meal cart is empty.<br>Add dishes from the menu to pre-order.
          </div>

          <!-- Cart Items -->
          <div v-else class="space-y-3 mb-4">
            <div v-for="item in cart" :key="item.id" class="flex items-center justify-between text-xs bg-slate-950/60 p-2.5 rounded-xl border border-white/5">
              <div>
                <span class="font-bold text-white block">{{ item.name }}</span>
                <span class="text-gray-400">₹{{ item.price_full }} each</span>
              </div>
              <div class="flex items-center gap-2">
                <button @click="updateQty(item, -1)" class="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-white"><Minus class="w-3 h-3" /></button>
                <span class="font-bold text-white">{{ item.qty }}</span>
                <button @click="updateQty(item, 1)" class="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-white"><Plus class="w-3 h-3" /></button>
              </div>
            </div>

            <!-- Loyalty Coin Slider / Redemption -->
            <div class="bg-yellow-950/20 border border-yellow-500/20 rounded-2xl p-3.5 text-xs space-y-2">
              <div class="flex justify-between items-center">
                <span class="font-bold text-yellow-300 flex items-center gap-1">
                  <Coins class="w-3.5 h-3.5 text-yellow-400" /> Use Loyalty Points
                </span>
                <span class="text-gray-400">Max: {{ userPoints }} pts</span>
              </div>
              <input type="range" min="0" :max="userPoints" step="50" v-model.number="redeemPoints" class="w-full accent-yellow-400 cursor-pointer" />
              <div class="flex justify-between text-[11px] text-yellow-400 font-bold">
                <span>Redeeming: {{ redeemPoints }} points</span>
                <span>-₹{{ discountFromPoints.toFixed(2) }} discount</span>
              </div>
            </div>

            <!-- Cart Bill Summary -->
            <div class="border-t border-white/10 pt-3 space-y-1.5 text-xs">
              <div class="flex justify-between text-gray-400">
                <span>Subtotal:</span>
                <span class="text-white font-bold">₹{{ cartSubtotal }}</span>
              </div>
              <div v-if="discountFromPoints > 0" class="flex justify-between text-yellow-400 font-bold">
                <span>Points Discount:</span>
                <span>-₹{{ discountFromPoints.toFixed(2) }}</span>
              </div>
              <div class="border-t border-white/10 pt-2 flex justify-between text-base font-black text-white">
                <span>Payable at Halt:</span>
                <span class="text-emerald-400">₹{{ cartFinalTotal.toFixed(2) }}</span>
              </div>
            </div>

            <button 
              @click="placeHaltOrder"
              class="w-full py-3 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-orange-600/30 transition-all flex items-center justify-center gap-2 mt-4"
            >
              <CheckCircle class="w-4 h-4" /> Confirm Meal Pre-Order
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
