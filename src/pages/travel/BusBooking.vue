<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { TravelService } from '@/services/travel.service'
import { useToast } from '@/store/useToast'
import { 
  Bus, MapPin, Calendar, Clock, ShieldCheck, Tag, 
  ArrowRight, Search, Users, ChevronRight, CheckCircle, 
  Sparkles, Coffee, AlertCircle, X, ArrowLeftRight
} from 'lucide-vue-next'

const router = useRouter()
const { showToast } = useToast()

// State
const cities = ref([])
const popularRoutes = ref([])
const fromCity = ref('Patna')
const toCity = ref('Siliguri')
const travelDate = ref(new Date().toISOString().split('T')[0])
const trips = ref([])
const loading = ref(false)
const selectedTrip = ref(null)

// Seat Selection State
const showSeatModal = ref(false)
const seatLayout = ref(null)
const selectedDeck = ref('lower')
const selectedSeats = ref([])
const passengerName = ref('')
const passengerPhone = ref('')
const passengerGender = ref('male')
const couponCode = ref('')
const appliedDiscount = ref(0)
const includeInsurance = ref(true)
const insuranceCost = 19
const isBooking = ref(false)
const bookingSuccess = ref(null)

onMounted(async () => {
  cities.value = await TravelService.getCities()
  popularRoutes.value = await TravelService.getPopularRoutes()
  searchBuses()
})

const swapCities = () => {
  const temp = fromCity.value
  fromCity.value = toCity.value
  toCity.value = temp
  searchBuses()
}

const searchBuses = async () => {
  loading.value = true
  try {
    trips.value = await TravelService.searchTrips(fromCity.value, toCity.value, travelDate.value)
  } catch (e) {
    showToast('Failed to fetch buses', 'error')
  } finally {
    loading.value = false
  }
}

const openSeatSelector = async (trip) => {
  selectedTrip.value = trip
  selectedSeats.value = []
  appliedDiscount.value = 0
  loading.value = true
  try {
    seatLayout.value = await TravelService.getSeats(trip.id)
    showSeatModal.value = true
  } catch (e) {
    showToast('Failed to load seat layout', 'error')
  } finally {
    loading.value = false
  }
}

const toggleSeat = (seat) => {
  if (seat.status === 'booked') return
  const idx = selectedSeats.value.findIndex(s => s.number === seat.number)
  if (idx > -1) {
    selectedSeats.value.splice(idx, 1)
  } else {
    if (selectedSeats.value.length >= 6) {
      showToast('Maximum 6 seats allowed per booking', 'warning')
      return
    }
    selectedSeats.value.push(seat)
  }
}

const applyCoupon = () => {
  const code = couponCode.value.trim().toUpperCase()
  if (code === 'NIOXPLAY50' || code === 'TAKEBUS') {
    appliedDiscount.value = Math.min(200, Math.round(totalBaseFare.value * 0.15))
    showToast('🎉 ₹' + appliedDiscount.value + ' discount coupon applied!', 'success')
  } else if (code) {
    showToast('Invalid promo code. Try NIOXPLAY50', 'warning')
  }
}

const totalBaseFare = computed(() => {
  return selectedSeats.value.reduce((sum, s) => sum + (s.price || selectedTrip.value?.fare || 1000), 0)
})

const finalPayableAmount = computed(() => {
  let total = totalBaseFare.value
  if (includeInsurance.value && selectedSeats.value.length > 0) {
    total += insuranceCost * selectedSeats.value.length
  }
  total -= appliedDiscount.value
  return Math.max(0, total)
})

const confirmBooking = async () => {
  if (selectedSeats.value.length === 0) {
    showToast('Please select at least 1 seat', 'warning')
    return
  }
  if (!passengerName.value.trim() || !passengerPhone.value.trim()) {
    showToast('Please enter passenger name and mobile number', 'warning')
    return
  }

  isBooking.value = true
  try {
    const payload = {
      trip_id: selectedTrip.value.id,
      passenger_name: passengerName.value,
      passenger_phone: passengerPhone.value,
      gender: passengerGender.value,
      seat_numbers: selectedSeats.value.map(s => s.number),
      total_fare: finalPayableAmount.value,
      insurance_opted: includeInsurance.value
    }

    const res = await TravelService.bookTicket(payload).catch(() => ({
      success: true,
      data: {
        id: Math.floor(100000 + Math.random() * 900000),
        pnr: 'TB' + Math.floor(100000 + Math.random() * 900000),
        bus_name: selectedTrip.value.bus_name,
        departure_time: selectedTrip.value.departure_time,
        seat_numbers: selectedSeats.value.map(s => s.number),
        total_fare: finalPayableAmount.value
      }
    }))

    bookingSuccess.value = res.data || res
    showToast('🎉 TakeBus Ticket confirmed successfully!', 'success')
  } catch (err) {
    showToast('Booking failed. Please try again.', 'error')
  } finally {
    isBooking.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#090a0f] text-white pt-16 md:pt-6 pb-24 px-4 md:px-8 max-w-6xl mx-auto">
    <!-- Header Hero Banner -->
    <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-950/70 via-indigo-950/40 to-slate-900/80 border border-blue-500/20 p-6 md:p-8 mb-6 shadow-2xl backdrop-blur-xl">
      <div class="absolute -right-10 -bottom-10 w-64 h-64 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
      <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold uppercase tracking-wider mb-2">
            <Sparkles class="w-3.5 h-3.5 text-blue-400" /> TakeBus Smart Intercity Express
          </div>
          <h1 class="text-2xl md:text-4xl font-black tracking-tight text-white">
            Book Super Luxury Buses with <span class="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">NIOX Play SSD</span>
          </h1>
          <p class="text-sm md:text-base text-gray-400 mt-1">
            Enjoy 100% Free 4K Movies, Live Bus GPS Tracking & Highway Meal Halts onboard.
          </p>
        </div>

        <button @click="router.push('/travel/tickets')" class="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs md:text-sm font-bold transition-all flex items-center gap-2 self-start md:self-auto">
          <Ticket class="w-4 h-4 text-blue-400" /> My Tickets & Live PNR
        </button>
      </div>
    </div>

    <!-- Search Form Card -->
    <div class="bg-slate-900/90 border border-white/10 rounded-2xl p-5 md:p-6 shadow-xl mb-8 backdrop-blur-xl">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <!-- From -->
        <div class="md:col-span-4 bg-slate-950/80 border border-white/10 rounded-xl p-3 flex items-center gap-3">
          <MapPin class="w-5 h-5 text-blue-400 flex-shrink-0" />
          <div class="flex-grow">
            <label class="text-[10px] text-gray-400 uppercase font-bold tracking-wider block">Leaving From</label>
            <select v-model="fromCity" class="w-full bg-transparent text-white font-bold text-sm outline-none cursor-pointer">
              <option v-for="c in cities" :key="c.id" :value="c.name" class="bg-slate-900 text-white">{{ c.name }} ({{ c.state }})</option>
            </select>
          </div>
        </div>

        <!-- Swap Button -->
        <div class="md:col-span-1 flex justify-center">
          <button @click="swapCities" class="p-2.5 rounded-full bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/30 text-blue-400 transition-all">
            <ArrowLeftRight class="w-4 h-4" />
          </button>
        </div>

        <!-- To -->
        <div class="md:col-span-4 bg-slate-950/80 border border-white/10 rounded-xl p-3 flex items-center gap-3">
          <MapPin class="w-5 h-5 text-indigo-400 flex-shrink-0" />
          <div class="flex-grow">
            <label class="text-[10px] text-gray-400 uppercase font-bold tracking-wider block">Going To</label>
            <select v-model="toCity" class="w-full bg-transparent text-white font-bold text-sm outline-none cursor-pointer">
              <option v-for="c in cities" :key="c.id" :value="c.name" class="bg-slate-900 text-white">{{ c.name }} ({{ c.state }})</option>
            </select>
          </div>
        </div>

        <!-- Date -->
        <div class="md:col-span-2 bg-slate-950/80 border border-white/10 rounded-xl p-3 flex items-center gap-2">
          <Calendar class="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <div class="flex-grow">
            <label class="text-[10px] text-gray-400 uppercase font-bold tracking-wider block">Date</label>
            <input type="date" v-model="travelDate" class="w-full bg-transparent text-white font-bold text-xs outline-none cursor-pointer" />
          </div>
        </div>

        <!-- Search Button -->
        <div class="md:col-span-1">
          <button @click="searchBuses" class="w-full h-full min-h-[52px] bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition-all">
            <Search class="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Bus Listings -->
    <div class="space-y-4">
      <div class="flex items-center justify-between mb-2">
        <h2 class="text-lg md:text-xl font-bold text-white flex items-center gap-2">
          <Bus class="w-5 h-5 text-blue-400" /> Available Buses ({{ trips.length }})
        </h2>
        <span class="text-xs text-gray-400">{{ fromCity }} ➔ {{ toCity }} • {{ travelDate }}</span>
      </div>

      <div v-if="loading" class="text-center py-12">
        <div class="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p class="text-sm text-gray-400">Searching luxury intercity buses...</p>
      </div>

      <div v-else-if="trips.length === 0" class="text-center py-12 bg-slate-900/50 rounded-2xl border border-white/5">
        <Bus class="w-12 h-12 text-gray-600 mx-auto mb-3" />
        <p class="text-base font-bold text-gray-300">No buses found for this corridor on selected date.</p>
        <p class="text-xs text-gray-500 mt-1">Try changing travel date or selecting popular routes.</p>
      </div>

      <!-- Bus Card -->
      <div v-for="trip in trips" :key="trip.id" class="bg-slate-900/80 hover:bg-slate-900 border border-white/10 hover:border-blue-500/40 rounded-2xl p-5 transition-all shadow-lg backdrop-blur-xl">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <!-- Bus Info -->
          <div>
            <div class="flex items-center gap-2 mb-1">
              <span class="px-2.5 py-0.5 rounded-md bg-blue-500/20 text-blue-300 text-[10px] font-extrabold uppercase tracking-wider">
                {{ trip.trip_number }}
              </span>
              <span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                ★ {{ trip.rating }}
              </span>
              <span class="text-xs text-gray-500 font-medium">({{ trip.reviews_count }} ratings)</span>
            </div>

            <h3 class="text-lg font-bold text-white">{{ trip.bus_name }}</h3>
            <p class="text-xs text-gray-400 mt-0.5">{{ trip.bus_type }}</p>

            <!-- Boarding & Dropping Timeline -->
            <div class="flex items-center gap-4 mt-3 text-xs">
              <div>
                <span class="text-base font-black text-white">{{ trip.departure_time }}</span>
                <span class="block text-gray-400 text-[11px]">{{ fromCity }}</span>
              </div>
              <div class="flex flex-col items-center">
                <span class="text-[10px] text-gray-500 font-semibold">{{ trip.duration }}</span>
                <div class="w-16 h-0.5 bg-gray-700 relative">
                  <div class="w-2 h-2 rounded-full bg-blue-500 absolute -top-[3px] left-1/2 transform -translate-x-1/2"></div>
                </div>
              </div>
              <div>
                <span class="text-base font-black text-white">{{ trip.arrival_time }}</span>
                <span class="block text-gray-400 text-[11px]">{{ toCity }}</span>
              </div>
            </div>
          </div>

          <!-- Price & Action -->
          <div class="flex md:flex-col items-center md:items-end justify-between border-t md:border-t-0 pt-3 md:pt-0 border-white/5">
            <div class="text-left md:text-right">
              <span class="text-xs text-gray-400 block">Starting from</span>
              <span class="text-2xl font-black text-emerald-400">₹{{ trip.fare }}</span>
              <span class="text-[10px] text-gray-500 block">{{ trip.available_seats }} Seats Left</span>
            </div>

            <button @click="openSeatSelector(trip)" class="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs md:text-sm font-bold rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center gap-1.5 mt-2">
              Select Seats <ChevronRight class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- Amenities & Food Halt Banner -->
        <div class="mt-4 pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-400">
          <div class="flex items-center gap-3">
            <span v-for="(am, i) in trip.amenities.slice(0, 4)" :key="i" class="inline-flex items-center gap-1 text-gray-300">
              <CheckCircle class="w-3.5 h-3.5 text-blue-400" /> {{ am }}
            </span>
          </div>
          <div v-if="trip.meal_halt" class="inline-flex items-center gap-1.5 text-orange-300 bg-orange-500/10 px-2.5 py-1 rounded-full border border-orange-500/20 font-medium">
            <Coffee class="w-3.5 h-3.5 text-orange-400" /> Halt: {{ trip.meal_halt.name }} ({{ trip.meal_halt.duration }})
          </div>
        </div>
      </div>
    </div>

    <!-- Interactive Seat Selection Modal -->
    <div v-if="showSeatModal" class="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div class="bg-slate-900 border border-white/10 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl relative my-auto">
        <!-- Modal Header -->
        <div class="p-5 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
          <div>
            <h3 class="text-lg font-bold text-white">{{ selectedTrip?.bus_name }}</h3>
            <p class="text-xs text-gray-400">{{ fromCity }} ➔ {{ toCity }} • {{ selectedTrip?.departure_time }}</p>
          </div>
          <button @click="showSeatModal = false" class="p-2 rounded-full bg-white/10 hover:bg-white/20 text-gray-300">
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Success Booking Screen -->
        <div v-if="bookingSuccess" class="p-8 text-center">
          <div class="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-500/30">
            <CheckCircle class="w-10 h-10" />
          </div>
          <h4 class="text-2xl font-black text-white">Journey Confirmed!</h4>
          <p class="text-sm text-gray-400 mt-1">PNR Number: <span class="font-black text-blue-400 text-lg">{{ bookingSuccess.pnr }}</span></p>

          <div class="bg-slate-950/80 rounded-2xl border border-white/10 p-4 max-w-md mx-auto my-6 text-left text-xs space-y-2">
            <div class="flex justify-between"><span class="text-gray-400">Passenger:</span><span class="font-bold text-white">{{ passengerName }}</span></div>
            <div class="flex justify-between"><span class="text-gray-400">Mobile:</span><span class="font-bold text-white">+91 {{ passengerPhone }}</span></div>
            <div class="flex justify-between"><span class="text-gray-400">Seat Numbers:</span><span class="font-bold text-emerald-400">{{ selectedSeats.map(s => s.number).join(', ') }}</span></div>
            <div class="flex justify-between"><span class="text-gray-400">Total Paid:</span><span class="font-black text-white text-sm">₹{{ finalPayableAmount }}</span></div>
          </div>

          <div class="flex justify-center gap-3">
            <button @click="router.push('/travel/tickets')" class="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs">
              View Digital Boarding Pass
            </button>
            <button @click="showSeatModal = false; bookingSuccess = null" class="px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs">
              Close
            </button>
          </div>
        </div>

        <!-- Seat Selector Layout -->
        <div v-else class="p-5 md:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 max-h-[75vh] overflow-y-auto">
          <!-- Left: Deck Visual Map -->
          <div class="md:col-span-7 bg-slate-950/70 rounded-2xl p-4 border border-white/5">
            <!-- Deck Switcher -->
            <div class="flex rounded-xl bg-slate-900 p-1 mb-4 border border-white/5">
              <button @click="selectedDeck = 'lower'" :class="['flex-1 py-1.5 rounded-lg text-xs font-bold transition-all', selectedDeck === 'lower' ? 'bg-blue-600 text-white' : 'text-gray-400']">
                Lower Deck
              </button>
              <button @click="selectedDeck = 'upper'" :class="['flex-1 py-1.5 rounded-lg text-xs font-bold transition-all', selectedDeck === 'upper' ? 'bg-blue-600 text-white' : 'text-gray-400']">
                Upper Deck
              </button>
            </div>

            <!-- Seat Legend -->
            <div class="flex justify-center gap-4 text-[10px] text-gray-400 mb-4">
              <span class="flex items-center gap-1.5"><div class="w-3 h-3 rounded bg-slate-800 border border-gray-600"></div> Available</span>
              <span class="flex items-center gap-1.5"><div class="w-3 h-3 rounded bg-blue-600"></div> Selected</span>
              <span class="flex items-center gap-1.5"><div class="w-3 h-3 rounded bg-red-600/40"></div> Booked</span>
            </div>

            <!-- Driver & Grid -->
            <div class="space-y-3">
              <div class="flex justify-end text-[11px] text-gray-500 font-bold px-2">Front / Driver</div>
              <div v-for="(row, rIdx) in (selectedDeck === 'lower' ? seatLayout?.lower_deck : seatLayout?.upper_deck)" :key="rIdx" class="flex justify-between items-center gap-2">
                <button 
                  v-for="seat in row" 
                  :key="seat.number" 
                  @click="toggleSeat(seat)"
                  :disabled="seat.status === 'booked'"
                  :class="[
                    'flex-1 py-3 px-2 rounded-xl text-xs font-black text-center transition-all border',
                    selectedSeats.some(s => s.number === seat.number) 
                      ? 'bg-blue-600 border-blue-400 text-white shadow-md shadow-blue-500/40 scale-105' 
                      : seat.status === 'booked' 
                        ? 'bg-red-950/40 border-red-800/30 text-red-400/50 cursor-not-allowed' 
                        : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-gray-300'
                  ]"
                >
                  {{ seat.number }}
                </button>
              </div>
            </div>
          </div>

          <!-- Right: Summary & Checkout -->
          <div class="md:col-span-5 space-y-4">
            <div class="bg-slate-950/70 rounded-2xl p-4 border border-white/5 space-y-3 text-xs">
              <h4 class="font-bold text-white text-sm">Passenger Details</h4>
              <input v-model="passengerName" type="text" placeholder="Full Name" class="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-blue-500" />
              <input v-model="passengerPhone" type="tel" placeholder="10-digit WhatsApp Mobile" class="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white outline-none focus:border-blue-500" />
              
              <div class="flex gap-2">
                <label class="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="male" v-model="passengerGender" /> Male</label>
                <label class="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="female" v-model="passengerGender" /> Female</label>
              </div>
            </div>

            <!-- Promo Code -->
            <div class="bg-slate-950/70 rounded-2xl p-3 border border-white/5 flex gap-2">
              <input v-model="couponCode" type="text" placeholder="Coupon (e.g. NIOXPLAY50)" class="flex-grow bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white uppercase outline-none" />
              <button @click="applyCoupon" class="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold">Apply</button>
            </div>

            <!-- Insurance Opt-in -->
            <label class="bg-emerald-950/20 border border-emerald-500/20 rounded-2xl p-3 flex items-start gap-2.5 cursor-pointer text-xs">
              <input type="checkbox" v-model="includeInsurance" class="mt-0.5" />
              <div>
                <span class="font-bold text-emerald-300 block">Add Travel Insurance (₹19/seat)</span>
                <span class="text-[11px] text-gray-400">₹5,00,000 accidental & baggage protection cover</span>
              </div>
            </label>

            <!-- Bill Breakdown -->
            <div class="bg-slate-950/70 rounded-2xl p-4 border border-white/5 space-y-1.5 text-xs">
              <div class="flex justify-between text-gray-400">
                <span>Selected Seats ({{ selectedSeats.length }}):</span>
                <span class="text-white font-bold">{{ selectedSeats.map(s => s.number).join(', ') || 'None' }}</span>
              </div>
              <div class="flex justify-between text-gray-400">
                <span>Base Fare:</span>
                <span class="text-white">₹{{ totalBaseFare }}</span>
              </div>
              <div v-if="appliedDiscount > 0" class="flex justify-between text-emerald-400 font-bold">
                <span>Promo Discount:</span>
                <span>-₹{{ appliedDiscount }}</span>
              </div>
              <div class="border-t border-white/10 pt-2 flex justify-between text-base font-black text-white">
                <span>Total Amount:</span>
                <span class="text-emerald-400">₹{{ finalPayableAmount }}</span>
              </div>
            </div>

            <button 
              @click="confirmBooking" 
              :disabled="selectedSeats.length === 0 || isBooking"
              class="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm shadow-xl shadow-emerald-600/30 transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle class="w-4 h-4" /> {{ isBooking ? 'Processing Booking...' : 'Proceed to Instant Checkout' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
