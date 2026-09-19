import { App } from '@capacitor/app'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import { Network } from '@capacitor/network'
import { Preferences } from '@capacitor/preferences'
import { Device } from '@capacitor/device'
import { checkEdgeConnectivity } from '../store/api'

export const isNativePlatform = () => {
  if (typeof window === 'undefined') return false
  return window.Capacitor && window.Capacitor.isNativePlatform()
}

/**
 * Initialize Capacitor Native Mobile Features (Android & iOS)
 */
export const initCapacitorApp = async (router) => {
  try {
    // 1. Configure Status Bar for modern dark cinematic aesthetic
    if (isNativePlatform()) {
      await StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
      await StatusBar.setBackgroundColor({ color: '#090a0f' }).catch(() => {})
      await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {})
    }

    // 2. Hide Splash Screen smoothly once UI is mounted
    setTimeout(async () => {
      await SplashScreen.hide().catch(() => {})
    }, 600)

    // 3. Network Connectivity Listener (Auto switch between In-Bus Wi-Fi Edge Box & 4G/5G Cloud)
    await Network.addListener('networkStatusChange', async (status) => {
      console.log('📡 Network status changed:', status.connectionType, status.connected)
      await checkEdgeConnectivity()
    }).catch(() => {})

    // 4. Hardware Back Button Handler (Android)
    if (isNativePlatform() && router) {
      await App.addListener('backButton', ({ canGoBack }) => {
        const currentPath = router.currentRoute.value.path
        if (currentPath === '/' || currentPath === '/myspace') {
          App.minimizeApp().catch(() => {})
        } else if (canGoBack) {
          router.back()
        } else {
          router.push('/')
        }
      }).catch(() => {})
    }

    // 5. Initial Edge Wi-Fi Probe
    await checkEdgeConnectivity()

    // 6. Device Telemetry Info
    const info = await Device.getInfo().catch(() => ({}))
    console.log(`🚀 NIOX Play Native Engine initialized on ${info.platform || 'web'} (${info.model || 'browser'})`)
  } catch (err) {
    console.warn('Capacitor initialization notice:', err)
  }
}

/**
 * Native Preferences Storage Helpers (with fallback to localStorage)
 */
export const StorageService = {
  async set(key, value) {
    const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value)
    try {
      await Preferences.set({ key, value: stringValue })
    } catch {
      localStorage.setItem(key, stringValue)
    }
  },

  async get(key) {
    try {
      const { value } = await Preferences.get({ key })
      if (value !== null && value !== undefined) {
        try { return JSON.parse(value) } catch { return value }
      }
    } catch {}
    
    const localVal = localStorage.getItem(key)
    if (localVal) {
      try { return JSON.parse(localVal) } catch { return localVal }
    }
    return null
  },

  async remove(key) {
    try {
      await Preferences.remove({ key })
    } catch {}
    localStorage.removeItem(key)
  },

  async clear() {
    try {
      await Preferences.clear()
    } catch {}
    localStorage.clear()
  }
}
