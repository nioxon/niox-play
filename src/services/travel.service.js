import axios from 'axios'
import { connectionState } from '../store/api'

// Resolve NIOX Core API base URL (Passenger ticketing, TakeBus, Halts, WhatsApp)
export const getNioxApiBase = () => {
  if (connectionState.isLocalBus && connectionState.apiBase && !connectionState.apiBase.includes('nioxplay.com')) {
    return connectionState.apiBase
  }

  if (typeof window !== 'undefined') {
    const isNative = Boolean(
      (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
      window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'ionic:' ||
      (window.location.hostname === 'localhost' && !import.meta.env.DEV)
    )
    if (isNative) {
      return 'https://master-api.nioxon.cloud/api/v1'
    }

    const host = window.location.hostname.toLowerCase()
    if (host.includes('nioxplay.com') || host.includes('nioxon.cloud') || host.includes('nioxon.ink')) {
      return 'https://master-api.nioxon.cloud/api/v1'
    }
  }

  const envUrl = import.meta.env.VITE_NIOX_API_URL
  if (envUrl) return envUrl.replace(/\/+$/, '')

  return 'https://master-api.nioxon.cloud/api/v1'
}

const nioxApiClient = axios.create({
  baseURL: getNioxApiBase(),
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json'
  }
})

// Attach auth token if available
nioxApiClient.interceptors.request.use((config) => {
  config.baseURL = getNioxApiBase()
  const userStr = localStorage.getItem('niox_user')
  if (userStr) {
    try {
      const user = JSON.parse(userStr)
      if (user?.token) {
        config.headers.Authorization = `Bearer ${user.token}`
      }
    } catch {}
  }
  return config
})

export const TravelService = {
  // 🏙️ Cities & Popular Corridors
  async getCities() {
    try {
      const res = await nioxApiClient.get('/passenger/cities')
      return res.data?.data || res.data || []
    } catch {
      // Offline fallback cities for smooth offline demo
      return [
        { id: 1, name: 'Patna', state: 'Bihar', code: 'PAT', is_popular: true },
        { id: 2, name: 'Siliguri', state: 'West Bengal', code: 'IXB', is_popular: true },
        { id: 3, name: 'Ranchi', state: 'Jharkhand', code: 'IXR', is_popular: true },
        { id: 4, name: 'Kolkata', state: 'West Bengal', code: 'CCU', is_popular: true },
        { id: 5, name: 'Varanasi', state: 'Uttar Pradesh', code: 'VNS', is_popular: true },
        { id: 6, name: 'Delhi', state: 'Delhi NCR', code: 'DEL', is_popular: true },
        { id: 7, name: 'Muzaffarpur', state: 'Bihar', code: 'MZU', is_popular: false },
        { id: 8, name: 'Darbhanga', state: 'Bihar', code: 'DBG', is_popular: false }
      ]
    }
  },

  async getPopularRoutes() {
    try {
      const res = await nioxApiClient.get('/passenger/popular-routes')
      return res.data?.data || res.data || []
    } catch {
      return [
        { id: 101, origin: 'Patna', destination: 'Siliguri', duration: '11h 30m', starting_fare: 850, buses_count: 14, tags: ['Super Fast', 'AC Sleeper'] },
        { id: 102, origin: 'Patna', destination: 'Ranchi', duration: '7h 45m', starting_fare: 600, buses_count: 22, tags: ['Express', 'Volvo Multi-Axle'] },
        { id: 103, origin: 'Ranchi', destination: 'Kolkata', duration: '8h 15m', starting_fare: 750, buses_count: 18, tags: ['AC Luxury', 'Meal Halt'] },
        { id: 104, origin: 'Patna', destination: 'Varanasi', duration: '5h 00m', starting_fare: 450, buses_count: 12, tags: ['Express Seater'] }
      ]
    }
  },

  // 🔍 Trip Search & Live Inventory
  async searchTrips(fromCity, toCity, date) {
    try {
      const res = await nioxApiClient.get('/passenger/search', {
        params: { from: fromCity, to: toCity, date }
      })
      return res.data?.data || res.data || []
    } catch {
      return [
        {
          id: 1,
          trip_number: 'TB-9944',
          bus_name: 'TakeBus Royal Star Multi-Axle Volvo',
          bus_type: '2+1 AC Luxury Sleeper',
          departure_time: '08:30 PM',
          arrival_time: '07:30 AM',
          duration: '11h 00m',
          fare: 1150,
          available_seats: 18,
          rating: 4.8,
          reviews_count: 142,
          amenities: ['Wi-Fi 5G & NIOX Play SSD', 'Charging Port', 'Blanket', 'Reading Light', 'GPS Tracking', 'Water Bottle'],
          boarding_points: [{ time: '08:30 PM', location: 'Patna Junction - Gate 1' }, { time: '09:00 PM', location: 'Bairiya ISBT Bus Terminal' }],
          dropping_points: [{ time: '07:00 AM', location: 'Siliguri Junction' }, { time: '07:30 AM', location: 'Tenzing Norgay Central Bus Terminus' }],
          meal_halt: { name: 'Highway King Food Court & Dhaba', duration: '35 mins', distance: '180 km from origin' }
        },
        {
          id: 2,
          trip_number: 'TB-8812',
          bus_name: 'TakeBus Platinum Gold Sleeper',
          bus_type: '2+2 AC Seater/Sleeper',
          departure_time: '09:45 PM',
          arrival_time: '08:45 AM',
          duration: '11h 00m',
          fare: 950,
          available_seats: 12,
          rating: 4.6,
          reviews_count: 98,
          amenities: ['NIOX Play Offline Screen', 'USB Port', 'Live Camera Security', 'Emergency SOS'],
          boarding_points: [{ time: '09:45 PM', location: 'Bairiya ISBT Bus Terminal' }],
          dropping_points: [{ time: '08:45 AM', location: 'Tenzing Norgay Central Bus Terminus' }],
          meal_halt: { name: 'Purnea Highway Grand Halt', duration: '30 mins', distance: '220 km' }
        }
      ]
    }
  },

  // 💺 Visual Seat Layout & Berths
  async getSeats(tripId) {
    try {
      const res = await nioxApiClient.get(`/passenger/trips/${tripId}/seats`)
      return res.data?.data || res.data || {}
    } catch {
      // Mock luxury 2+1 layout (Lower & Upper)
      return {
        trip_id: tripId,
        lower_deck: [
          [{ number: 'L1', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }, { number: 'L2', type: 'sleeper', price: 1150, status: 'booked', gender: 'male' }, { number: 'L3', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }],
          [{ number: 'L4', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }, { number: 'L5', type: 'sleeper', price: 1150, status: 'booked', gender: 'female' }, { number: 'L6', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }],
          [{ number: 'L7', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }, { number: 'L8', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }, { number: 'L9', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }],
          [{ number: 'L10', type: 'sleeper', price: 1150, status: 'booked', gender: 'male' }, { number: 'L11', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }, { number: 'L12', type: 'sleeper', price: 1150, status: 'available', gender: 'any' }]
        ],
        upper_deck: [
          [{ number: 'U1', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }, { number: 'U2', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }, { number: 'U3', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }],
          [{ number: 'U4', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }, { number: 'U5', type: 'sleeper', price: 1250, status: 'booked', gender: 'female' }, { number: 'U6', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }],
          [{ number: 'U7', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }, { number: 'U8', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }, { number: 'U9', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }],
          [{ number: 'U10', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }, { number: 'U11', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }, { number: 'U12', type: 'sleeper', price: 1250, status: 'available', gender: 'any' }]
        ]
      }
    }
  },

  // 🎫 Ticket Booking & Payment
  async bookTicket(payload) {
    const res = await nioxApiClient.post('/passenger/book', payload)
    return res.data
  },

  async verifyPayment(bookingId, paymentData) {
    const res = await nioxApiClient.post(`/passenger/book/${bookingId}/pay`, paymentData)
    return res.data
  },

  // 📄 PNR Lookup & My Tickets
  async getTicketByPnr(pnr) {
    try {
      const res = await nioxApiClient.get(`/passenger/tickets/${pnr}`)
      return res.data?.data || res.data
    } catch {
      return null
    }
  },

  async getMyTickets() {
    try {
      const res = await nioxApiClient.get('/passenger/my-tickets')
      return res.data?.data || res.data || []
    } catch {
      return []
    }
  },

  // 🍽️ Highway Food Stops & Digital Menu
  async getFoodHalts(params = {}) {
    try {
      const res = await nioxApiClient.get('/passenger/food-halts', { params })
      return res.data?.data || res.data || []
    } catch {
      return [
        {
          id: 1,
          name: 'Highway King Express Dhaba & Food Court',
          address: 'NH-31 Expressway, Purnea Corridor (Milestone 182)',
          rating: 4.8,
          reviews_count: 340,
          cuisines: ['North Indian', 'Highway Special Thali', 'Snacks & Tea'],
          amenities: ['Clean AC Washrooms', 'Large Bus Parking', 'Free Wi-Fi', '24x7 Power Backup'],
          cover_image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600&auto=format&fit=crop&q=80',
          menu_items: [
            { id: 101, name: 'Special Highway Shahi Thali', category: 'Thali', price_full: 220, is_veg: true, popular: true },
            { id: 102, name: 'Dal Makhani Desi Ghee', category: 'Main Course', price_full: 190, is_veg: true, popular: true },
            { id: 103, name: 'Paneer Butter Masala', category: 'Main Course', price_full: 240, is_veg: true, popular: true },
            { id: 104, name: 'Butter Tandoori Roti', category: 'Breads', price_full: 20, is_veg: true, popular: false },
            { id: 105, name: 'Kulhad Masala Chai & Pakoda', category: 'Snacks', price_full: 60, is_veg: true, popular: true }
          ]
        },
        {
          id: 2,
          name: 'Grand Royal Highway Oasis',
          address: 'NH-27 Corridor, Araria Bypass',
          rating: 4.7,
          reviews_count: 210,
          cuisines: ['Multi-Cuisine', 'South Indian', 'Chinese', 'Beverages'],
          amenities: ['Family Dining Hall', 'Clean Washrooms', 'Driver Lounge', 'ATM Counter'],
          cover_image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&auto=format&fit=crop&q=80',
          menu_items: [
            { id: 201, name: 'Special Masala Dosa', category: 'South Indian', price_full: 130, is_veg: true, popular: true },
            { id: 202, name: 'Veg Hakka Noodles & Manchurian', category: 'Chinese', price_full: 180, is_veg: true, popular: true },
            { id: 203, name: 'Fresh Cold Coffee with Ice Cream', category: 'Beverages', price_full: 90, is_veg: true, popular: true }
          ]
        }
      ]
    }
  },

  async getRestaurantDetail(id) {
    const res = await nioxApiClient.get(`/passenger/food-halts/${id}`)
    return res.data?.data || res.data
  },

  // 🪙 Passenger Loyalty Coins & Points
  async getPointConfig() {
    try {
      const res = await nioxApiClient.get('/restaurant/points/config')
      return res.data?.data || res.data
    } catch {
      return { point_to_inr_rate: 0.25, min_redeem_points: 100, max_discount_percent: 50 }
    }
  },

  async redeemPoints(payload) {
    const res = await nioxApiClient.post('/restaurant/points/redeem', payload)
    return res.data
  },

  // 🛡️ Travel Insurance & Loan Options
  async getInsuranceOptions() {
    try {
      const res = await nioxApiClient.get('/insurance-options')
      return res.data?.data || res.data || []
    } catch {
      return [
        { id: 1, name: 'TakeBus Comprehensive Travel Protect', premium: 19, coverage: '₹5,00,000 Accidental & Baggage Cover', provider: 'HDFC ERGO General Insurance' },
        { id: 2, name: 'Basic Journey Safety Cover', premium: 9, coverage: '₹2,00,000 Emergency Medical Cover', provider: 'ICICI Lombard' }
      ]
    }
  },

  async getLoanOptions() {
    try {
      const res = await nioxApiClient.get('/loan-options')
      return res.data?.data || res.data || []
    } catch {
      return [
        { id: 1, name: 'TakeBus Pay Later (BNPL)', interest_rate: '0% for 30 days', provider: 'Simpl & LazyPay' },
        { id: 2, name: 'Instant Travel EMI', interest_rate: '1.2% per month', provider: 'Bajaj Finserv' }
      ]
    }
  },

  // 📄 Public CMS Pages
  async getCmsPage(slug) {
    try {
      const res = await nioxApiClient.get(`/pages/${slug}`)
      return res.data?.data || res.data
    } catch {
      return null
    }
  }
}
