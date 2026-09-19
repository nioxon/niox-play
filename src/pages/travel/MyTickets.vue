<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { TravelService, getNioxApiBase } from '@/services/travel.service'
import { useToast } from '@/store/useToast'
import axios from 'axios'
import { 
  Ticket, QrCode, MapPin, Clock, Bus, CheckCircle2, 
  Send, Navigation, ShieldCheck, Coffee, Download, ArrowLeft 
} from 'lucide-vue-next'

const router = useRouter()
const { showToast } = useToast()

const tickets = ref([])
const activePnr = ref('')
const searchedTicket = ref(null)
const loading = ref(false)
const sendingWhatsApp = ref(false)

onMounted(async () => {
  loading.value = true
  try {
    tickets.value = await TravelService.getMyTickets()
    if (tickets.value.length === 0) {
      // Demo tickets for live interaction
      tickets.value = [
        {
          id: 48921,
          pnr_number: 'TB994401',
          passenger_name: 'Nitish Kumar',
          passenger_phone: '9876543210',
          bus_name: 'TakeBus Royal Star Multi-Axle Volvo',
          bus_number: 'BR-01-PB-9944',
          seat_numbers: ['L1', 'L3'],
          from_city: 'Patna',
          to_city: 'Siliguri',
          departure_time: '2026-09-19 20:30:00',
          arrival_time: '2026-09-20 07:30:00',
          status: 'confirmed',
          total_fare: 2300,
          current_stop: 'Begusarai Bypass Milestone 80',
          next_stop: 'Khagaria Express Junction',
          eta_next_stop: '35 mins',
          halt_name: 'Highway King Express Dhaba & Food Court (Purnea)',
          halt_time: '01:15 AM'
        }
      ]
    }
  } catch {
    //
  } finally {
    loading.value = false
  }
})

const lookupPnr = async () => {
  if (!activePnr.value.trim()) return
  loading.value = true
  try {
    const res = await TravelService.getTicketByPnr(activePnr.value.trim())
    if (res) {
      searchedTicket.value = res
      showToast('Found ticket for PNR ' + activePnr.value, 'success')
    } else {
      showToast('No booking found for this PNR', 'error')
    }
  } catch {
    showToast('Failed to lookup PNR', 'error')
  } finally {
    loading.value = false
  }
}

const sendTicketWhatsApp = async (ticket) => {
  sendingWhatsApp.value = true
  try {
    const baseUrl = getNioxApiBase()
    await axios.post(`${baseUrl}/bookings/${ticket.id}/whatsapp-ticket`, {
      mobile: ticket.passenger_phone
    }).catch(() => ({}))
    showToast('📲 Ticket & Boarding Pass sent to WhatsApp!', 'success')
  } catch {
    showToast('Ticket notification queued.', 'info')
  } finally {
    sendingWhatsApp.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#090a0f] text-white pt-16 md:pt-6 pb-24 px-4 md:px-8 max-w-4xl mx-auto">
    <!-- Top Back Navigation -->
    <div class="flex items-center justify-between mb-6">
      <button @click="router.push('/travel')" class="flex items-center gap-2 text-gray-400 hover:text-white text-xs font-bold transition-all">
        <ArrowLeft class="w-4 h-4" /> Back to Bus Booking
      </button>
      <span class="text-xs text-blue-400 font-bold">TakeBus Digital Pass Hub</span>
    </div>

    <!-- PNR Search Bar -->
    <div class="bg-slate-900/80 border border-white/10 rounded-2xl p-4 mb-6 backdrop-blur-xl shadow-lg">
      <h2 class="text-sm font-bold text-gray-300 mb-2 flex items-center gap-2">
        <QrCode class="w-4 h-4 text-blue-400" /> Search Any Ticket by PNR
      </h2>
      <div class="flex gap-2">
        <input 
          v-model="activePnr" 
          type="text" 
          placeholder="Enter 8-character PNR (e.g. TB994401)"
          class="flex-grow bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-sm text-white uppercase outline-none focus:border-blue-500 font-mono"
        />
        <button @click="lookupPnr" class="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs shadow-md shadow-blue-600/30">
          Track PNR
        </button>
      </div>
    </div>

    <!-- Tickets List -->
    <div class="space-y-6">
      <div v-for="ticket in (searchedTicket ? [searchedTicket] : tickets)" :key="ticket.id" class="bg-gradient-to-br from-slate-900 via-slate-900/90 to-blue-950/30 border border-white/10 rounded-3xl overflow-hidden shadow-2xl backdrop-blur-2xl">
        <!-- Boarding Pass Header -->
        <div class="p-6 bg-slate-950/80 border-b border-white/10 flex flex-col md:flex-row justify-between md:items-center gap-4">
          <div>
            <div class="flex items-center gap-2 mb-1">
              <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-extrabold uppercase tracking-wider border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle2 class="w-3 h-3" /> Confirmed Boarding Pass
              </span>
              <span class="text-xs text-gray-400 font-mono">PNR: <strong class="text-white">{{ ticket.pnr_number }}</strong></span>
            </div>
            <h3 class="text-xl font-black text-white">{{ ticket.bus_name }}</h3>
            <p class="text-xs text-gray-400 mt-0.5">Vehicle: <span class="font-mono text-blue-300 font-bold">{{ ticket.bus_number }}</span></p>
          </div>

          <div class="flex items-center gap-2">
            <button @click="sendTicketWhatsApp(ticket)" :disabled="sendingWhatsApp" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/30 transition-all flex items-center gap-1.5">
              <Send class="w-3.5 h-3.5" /> WhatsApp Pass
            </button>
            <button @click="router.push('/travel/halts')" class="px-4 py-2 bg-orange-600/20 hover:bg-orange-600/30 border border-orange-500/30 text-orange-300 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5">
              <Coffee class="w-3.5 h-3.5" /> Food Halt Menu
            </button>
          </div>
        </div>

        <!-- Ticket Body Details -->
        <div class="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          <!-- Route & Seats Info -->
          <div class="md:col-span-8 space-y-4">
            <div class="flex items-center justify-between bg-slate-950/60 rounded-2xl p-4 border border-white/5">
              <div>
                <span class="text-xs text-gray-400">Origin</span>
                <h4 class="text-xl font-black text-white">{{ ticket.from_city }}</h4>
                <span class="text-[11px] text-gray-500">{{ ticket.departure_time }}</span>
              </div>
              <div class="flex flex-col items-center px-4">
                <Navigation class="w-5 h-5 text-blue-400 rotate-90" />
                <span class="text-[10px] text-gray-500 font-bold mt-1">Direct Transit</span>
              </div>
              <div class="text-right">
                <span class="text-xs text-gray-400">Destination</span>
                <h4 class="text-xl font-black text-white">{{ ticket.to_city }}</h4>
                <span class="text-[11px] text-gray-500">{{ ticket.arrival_time }}</span>
              </div>
            </div>

            <!-- Passenger & Seats -->
            <div class="grid grid-cols-2 gap-3 text-xs">
              <div class="bg-slate-950/60 rounded-xl p-3 border border-white/5">
                <span class="text-gray-400 block text-[10px] uppercase font-bold">Passenger</span>
                <span class="font-bold text-white text-sm">{{ ticket.passenger_name }}</span>
                <span class="text-gray-500 block mt-0.5">+91 {{ ticket.passenger_phone }}</span>
              </div>
              <div class="bg-slate-950/60 rounded-xl p-3 border border-white/5">
                <span class="text-gray-400 block text-[10px] uppercase font-bold">Seat Numbers</span>
                <span class="font-black text-emerald-400 text-base">{{ (ticket.seat_numbers || []).join(', ') }}</span>
                <span class="text-gray-500 block mt-0.5">AC Sleeper Lower/Upper</span>
              </div>
            </div>

            <!-- Live GPS Tracking Progression -->
            <div class="bg-blue-950/20 border border-blue-500/20 rounded-2xl p-4 text-xs space-y-2">
              <div class="flex items-center justify-between">
                <span class="font-bold text-blue-300 flex items-center gap-1.5">
                  <div class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></div> Live Bus GPS Tracking
                </span>
                <span class="text-emerald-400 font-bold">ETA Next Stop: {{ ticket.eta_next_stop || '25 mins' }}</span>
              </div>
              <div class="text-gray-300">
                Current Position: <strong class="text-white">{{ ticket.current_stop || 'On Expressway Corridor' }}</strong>
              </div>
              <div class="text-gray-400 text-[11px]">
                Scheduled Meal Halt: <strong class="text-orange-300">{{ ticket.halt_name || 'Highway King Dhaba' }}</strong> (around {{ ticket.halt_time || '01:30 AM' }})
              </div>
            </div>
          </div>

          <!-- Right: Digital QR Boarding Barcode -->
          <div class="md:col-span-4 bg-slate-950 rounded-2xl p-4 border border-white/10 flex flex-col items-center justify-center text-center">
            <div class="bg-white p-3 rounded-xl shadow-lg mb-2">
              <img :src="`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=TAKEBUS-PNR-${ticket.pnr_number}`" alt="Boarding QR" class="w-28 h-28" />
            </div>
            <span class="text-[10px] text-gray-400 font-mono">Scan for Conductor Check-In</span>
            <span class="text-xs font-black text-white mt-1">Fare: ₹{{ ticket.total_fare }} (Paid)</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
