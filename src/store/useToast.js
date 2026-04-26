import { ref } from 'vue'

// State is defined outside the function so it acts as a global singleton
const toastMessage = ref('')
const toastType = ref('error') // 'error', 'success', 'info'
const isVisible = ref(false)
let timeout = null

export function useToast() {
  const showToast = (message, type = 'error', duration = 4000) => {
    toastMessage.value = message
    toastType.value = type
    isVisible.value = true

    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => {
      isVisible.value = false
    }, duration)
  }

  const hideToast = () => {
    isVisible.value = false
  }

  return { toastMessage, toastType, isVisible, showToast, hideToast }
}