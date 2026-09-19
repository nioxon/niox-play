import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './routes/index'
import axios from 'axios'
import { useToast } from '@/store/useToast'
import { initCapacitorApp } from '@/services/CapacitorService'

const app = createApp(App)

// Global Axios Interceptor for Network Errors
axios.interceptors.response.use(
  response => response,
  error => {
    const { showToast } = useToast()
    
    if (!error.response) {
      // Only show error if it's a real network error, ignore aborted ad requests
      if (error.code !== 'ECONNABORTED') {
        showToast('Network Error: Please check your internet connection.', 'error')
      }
    } else if (error.response.status >= 500) {
      showToast('Server Error: We are currently experiencing issues.', 'error')
    }
    
    return Promise.reject(error)
  }
)

app.use(router)
app.mount('#app')

// Initialize Capacitor Mobile Platform & Hardware Handlers
initCapacitorApp(router)
