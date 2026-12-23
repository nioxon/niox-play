import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './routes/index'
import axios from 'axios'
import { useToast } from '@/store/useToast'
import { initCapacitorApp } from '@/services/CapacitorService'
import { initTvNavigation } from '@/utils/tvNavigation'
import { isLocalBusConnected } from '@/store/api'
import SkeletonImage from '@/components/ui/SkeletonImage.vue'
import GridSkeleton from '@/components/ui/GridSkeleton.vue'
import DetailsSkeleton from '@/components/ui/DetailsSkeleton.vue'
import HeroBannerSkeleton from '@/components/home/HeroBannerSkeleton.vue'

const app = createApp(App)

// Globally register skeleton components
app.component('SkeletonImage', SkeletonImage)
app.component('GridSkeleton', GridSkeleton)
app.component('DetailsSkeleton', DetailsSkeleton)
app.component('HeroBannerSkeleton', HeroBannerSkeleton)


// Global Axios Interceptor for Network Errors
axios.interceptors.response.use(
  response => response,
  error => {
    const { showToast } = useToast()
    const reqUrl = String(error.config?.url || '')
    const isSuppressedCloudCall = Boolean(error.config?.skipNetworkToast) || (
      isLocalBusConnected() &&
      (reqUrl.includes('master-api.nioxon.cloud') || reqUrl.includes('nioxplay.nioxon.cloud'))
    )

    if (!error.response) {
      // Only show error if it's a real network error, ignore aborted ad requests and background cloud calls on bus LAN
      if (error.code !== 'ECONNABORTED' && !isSuppressedCloudCall) {
        showToast('Network Error: Please check your internet connection.', 'error')
      }
    } else if (error.response.status >= 500 && !isSuppressedCloudCall) {
      showToast('Server Error: We are currently experiencing issues.', 'error')
    }
    
    return Promise.reject(error)
  }
)

app.use(router)
app.mount('#app')

// Initialize Capacitor Mobile Platform & Hardware Handlers
initCapacitorApp(router)
initTvNavigation(router)
