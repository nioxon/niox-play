<script setup>
import { ref, onMounted } from 'vue'
import ContentRow from '@/components/home/ContentRow.vue'
import AuthService from '@/services/auth.service'
import WatchlistService from '@/services/watchlist.service'
import { useRouter } from 'vue-router'
import { useAuth } from '@/store/useAuth'
import { User } from 'lucide-vue-next'

const { userId, setUser } = useAuth()
const router = useRouter()

const isLoading = ref(true)
const isEditing = ref(false)
const isSaving = ref(false)
const watchlist = ref([])

const profile = ref({
  name: '',
  email: '',
  phone: '',
  avatar: '',
  plan: 'Free',
  expiry: '-'
})

const editForm = ref({
  name: '',
  email: '',
  phone: '',
  password: ''
})

const selectedFile = ref(null)
const previewImage = ref(null)

const fetchProfileAndData = async () => {
  try {
    isLoading.value = true
    const currentId = userId.value
    
    // Fetch profile and watchlist in parallel
    const [profileRes, watchlistRes] = await Promise.all([
      AuthService.getProfile(currentId),
      WatchlistService.getWatchlist(currentId)
    ])
    
    const profileData = profileRes?.Niox_Play_App || profileRes?.data || {}
    profile.value = {
      name: profileData.name || 'User',
      email: profileData.email || '',
      phone: profileData.phone || '',
      avatar: profileData.user_image || profileData.image || '',
      plan: profileData.plan_name || 'Free',
      expiry: profileData.plan_expiry || '-'
    }
    
    editForm.value = {
      name: profile.value.name,
      email: profile.value.email,
      phone: profile.value.phone,
      password: ''
    }

    const listData = watchlistRes?.Niox_Play_App || watchlistRes?.data || []
    const itemsArray = Array.isArray(listData) ? listData : (listData.watchlist || listData.data || [])
    watchlist.value = itemsArray.map(item => {
      const rawType = (item.video_type || item.post_type || item.type || '').toLowerCase()
      let type = 'movie'
      if (rawType === 'shows' || rawType === 'show' || item.show_id) type = 'show'
      else if (rawType === 'masala' || rawType === 'short' || item.masala_id) type = 'masala'

      return {
        id: item.post_id || item.masala_id || item.video_id || item.movie_id || item.show_id || item.id,
        title: item.post_title || item.masala_name || item.masala_title || item.video_title || item.movie_title || item.show_title || item.title || 'Untitled',
        image: item.post_image || item.masala_poster || item.masala_image || item.video_image || item.movie_poster || item.show_poster || item.image || '/assets/placeholder.png',
        type,
        match: item.masala_access || item.video_access || item.movie_access || item.show_access || 'Free'
      }
    })

  } catch (err) {
    if (err.response?.status === 401) {
      router.push('/login')
    }
    console.error('Failed to fetch profile data', err)
  } finally {
    isLoading.value = false
  }
}

const handleFileChange = (e) => {
  const file = e.target.files[0]
  if (file) {
    selectedFile.value = file
    previewImage.value = URL.createObjectURL(file)
  }
}

const saveProfile = async () => {
  try {
    isSaving.value = true
    const currentId = userId.value || 1
    
    const payload = {
      name: editForm.value.name,
      email: editForm.value.email,
      phone: editForm.value.phone
    }
    if (editForm.value.password) {
      payload.password = editForm.value.password
    }

    const res = await AuthService.updateProfile(currentId, payload, selectedFile.value)
    const data = res?.Niox_Play_App || res?.data || {}
    
    profile.value.name = payload.name
    profile.value.email = payload.email
    profile.value.phone = payload.phone
    if (data.user_image) {
       profile.value.avatar = data.user_image
    } else if (previewImage.value) {
       profile.value.avatar = previewImage.value
    }
    
    setUser({
      user_id: currentId,
      name: profile.value.name,
      email: profile.value.email,
      user_image: profile.value.avatar
    })
    
    isEditing.value = false
    selectedFile.value = null
    previewImage.value = null
  } catch (err) {
    console.error('Failed to update profile', err)
  } finally {
    isSaving.value = false
  }
}

const cancelEdit = () => {
  isEditing.value = false
  editForm.value = {
    name: profile.value.name,
    email: profile.value.email,
    phone: profile.value.phone,
    password: ''
  }
  selectedFile.value = null
  previewImage.value = null
}

onMounted(fetchProfileAndData)
</script>

<template>
  <div 
    class="min-h-screen px-4 md:px-12 pb-24 relative z-10 max-w-[1600px] mx-auto md:pt-28"
    :style="{ paddingTop: 'max(84px, calc(68px + env(safe-area-inset-top, 0px)))' }"
  >
    <!-- Loading Spinner -->
    <div v-if="isLoading" class="flex justify-center items-center h-[50vh]">
      <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
    </div>

    <div v-else>
      <!-- Profile Header Section -->
      <div class="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-10 border-b border-white/10 pb-12 mb-12">
        
        <!-- Glowing Avatar -->
        <div class="relative group" :class="{'cursor-pointer': isEditing}">
          <img 
            v-if="previewImage || profile.avatar" 
            :src="previewImage || profile.avatar" 
            alt="Profile" 
            class="w-32 h-32 md:w-40 md:h-40 rounded-full border-4 border-blue-500 shadow-[0_0_40px_rgba(59,130,246,0.4)] object-cover transition-transform duration-500" 
            :class="{'group-hover:scale-105': isEditing}" 
            @error="profile.avatar = ''"
          />
          <div 
            v-else 
            class="w-32 h-32 md:w-40 md:h-40 rounded-full border-4 border-blue-500 shadow-[0_0_40px_rgba(59,130,246,0.4)] bg-blue-600/20 text-blue-400 flex items-center justify-center transition-transform duration-500 shadow-inner"
            :class="{'group-hover:scale-105': isEditing}"
          >
            <User class="w-16 h-16 md:w-20 md:h-20" />
          </div>
          
          <!-- Edit Photo Overlay -->
          <label v-if="isEditing" class="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer m-1 border-4 border-transparent">
            <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path><path stroke-linecap="round" stroke-linejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
            <input type="file" class="hidden" accept="image/*" @change="handleFileChange" />
          </label>
          
          <!-- Toggle Edit Button -->
          <button v-if="!isEditing" @click="isEditing = true" class="absolute bottom-0 right-0 bg-[#090a0f]/80 hover:bg-white/20 backdrop-blur-xl p-2.5 rounded-full border border-white/20 transition-all duration-300 hover:scale-110 hover:shadow-[0_0_15px_rgba(255,255,255,0.3)]">
            <svg class="w-4 h-4 md:w-5 md:h-5 text-white" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
          </button>
        </div>
        
        <!-- User Info & Quick Actions -->
        <div v-if="!isEditing" class="flex-1 text-center md:text-left flex flex-col justify-center mt-2 md:mt-4">
          <h1 class="text-3xl md:text-5xl font-black text-white tracking-tight mb-2 drop-shadow-lg">{{ profile.name }}</h1>
          <p class="text-gray-400 font-medium mb-3">{{ profile.email }} <span v-if="profile.phone" class="mx-2">|</span> {{ profile.phone }}</p>
          
          <div class="flex flex-col md:flex-row items-center md:items-start gap-3 mt-1">
            <span class="bg-gradient-to-r from-blue-600 to-blue-400 text-white font-bold text-xs md:text-sm px-3 py-1.5 rounded border border-blue-400/50 shadow-[0_0_15px_rgba(59,130,246,0.5)] tracking-wider uppercase">
              {{ profile.plan }}
            </span>
            <span class="text-gray-400 text-sm md:text-base font-medium md:mt-1">Valid till {{ profile.expiry }}</span>
          </div>
          
          <div class="flex flex-wrap items-center justify-center md:justify-start gap-4 mt-8">
            <router-link to="/wallet" class="flex items-center text-sm font-bold text-yellow-300 bg-yellow-500/20 hover:bg-yellow-500/30 px-5 py-2.5 rounded-xl border border-yellow-500/40 shadow-[0_0_15px_rgba(234,179,8,0.2)] hover:scale-105 transition-all">
              <span class="mr-2 text-base">🪙</span>
              <span>Passenger Wallet & QR</span>
            </router-link>

            <button @click="isEditing = true" class="flex items-center text-sm font-bold text-gray-300 hover:text-white transition-all duration-300 bg-white/5 hover:bg-white/10 px-5 py-2.5 rounded-xl border border-white/5 hover:border-white/20 hover:scale-105">
              <svg class="w-5 h-5 mr-2 text-gray-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c-.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
              Account Settings
            </button>
          </div>
        </div>

        <!-- Edit Form -->
        <div v-else class="flex-1 w-full max-w-xl bg-[#1a1c23]/80 p-6 md:p-8 rounded-2xl border border-white/10 shadow-2xl mt-4 md:mt-0 backdrop-blur-md text-left">
          <h2 class="text-2xl font-bold text-white mb-6">Edit Profile</h2>
          <form @submit.prevent="saveProfile" class="space-y-5">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label class="block text-gray-400 text-xs font-bold mb-1.5 uppercase tracking-wider">Full Name</label>
                <input v-model="editForm.name" type="text" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3 rounded-lg focus:outline-none focus:border-blue-500 transition-colors" required />
              </div>
              <div>
                <label class="block text-gray-400 text-xs font-bold mb-1.5 uppercase tracking-wider">Email Address</label>
                <input v-model="editForm.email" type="email" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3 rounded-lg focus:outline-none focus:border-blue-500 transition-colors" required />
              </div>
              <div>
                <label class="block text-gray-400 text-xs font-bold mb-1.5 uppercase tracking-wider">Phone Number</label>
                <input v-model="editForm.phone" type="tel" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3 rounded-lg focus:outline-none focus:border-blue-500 transition-colors" required />
              </div>
              <div>
                <label class="block text-gray-400 text-xs font-bold mb-1.5 uppercase tracking-wider">New Password <span class="text-gray-600">(Optional)</span></label>
                <input v-model="editForm.password" type="password" class="w-full bg-[#090a0f] border border-white/10 text-white px-4 py-3 rounded-lg focus:outline-none focus:border-blue-500 transition-colors" placeholder="Leave blank to keep" />
              </div>
            </div>
            
            <div class="flex items-center justify-end gap-3 pt-4 border-t border-white/10 mt-6">
              <button type="button" @click="cancelEdit" class="px-6 py-2.5 rounded-lg font-bold text-sm text-gray-300 hover:text-white bg-white/5 hover:bg-white/10 transition-colors">
                Cancel
              </button>
              <button type="submit" :disabled="isSaving" class="px-6 py-2.5 rounded-lg font-bold text-sm bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white shadow-lg disabled:opacity-50 transition-all flex items-center">
                <svg v-if="isSaving" class="w-4 h-4 mr-2 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                {{ isSaving ? 'Saving...' : 'Save Changes' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Personal Content Rows -->
      <div class="space-y-8 md:space-y-12">
        <ContentRow v-if="watchlist.length > 0" title="My Watchlist" :items="watchlist" route-prefix="/movie/details" watch-prefix="/watch-movie" />
        <div v-else class="bg-[#1a1c23]/40 p-8 rounded-2xl border border-white/5 text-center max-w-4xl mx-auto">
          <h3 class="text-xl font-bold text-white mb-2">No items in your watchlist</h3>
          <p class="text-gray-400">Discover movies and shows to add to your list.</p>
        </div>
      </div>
    </div>
  </div>
</template>