<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import jsQR from 'jsqr';
import {
  Bus, QrCode, Wifi, X, Camera, Upload,
  CheckCircle2, AlertCircle, RefreshCw, Check
} from 'lucide-vue-next';
import {
  connectionState,
  checkEdgeConnectivity,
  isLocalBusConnected,
  getConfiguredEdgeIp,
  setConfiguredEdgeIp,
  isTravelModeLocked,
  setTravelModeLock
} from '@/store/api';
import { parseWifiQrPayload, isValidIpv4 } from '@/utils/wifiQr';

const router = useRouter();
const route = useRoute();

const isOpen = ref(false);
const step = ref('prompt'); // 'prompt' | 'scanner'

// QR Camera & Scanner State
const videoEl = ref(null);
const canvasEl = ref(null);
const isCameraActive = ref(false);
const cameraError = ref('');
const scanStatus = ref('');
const isConnecting = ref(false);
const connectResult = ref(null); // { connected: boolean, message: string }

const scannedSsid = ref('');
const scannedPassword = ref('');
const edgeIpInput = ref(getConfiguredEdgeIp());

let mediaStream = null;
let scanInterval = null;
let barcodeDetector = null;
let bootCheckTimer = null;
let hasAutoPromptedThisLaunch = false;

const markAutoPromptHandled = () => {
  hasAutoPromptedThisLaunch = true;
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem('niox_travel_auto_prompted', '1');
    sessionStorage.setItem('niox_travel_dismissed', '1');
  }
};

const stopCamera = () => {
  if (scanInterval) {
    clearInterval(scanInterval);
    scanInterval = null;
  }
  if (mediaStream) {
    for (const track of mediaStream.getTracks()) {
      track.stop();
    }
    mediaStream = null;
  }
  isCameraActive.value = false;
};

const closeModal = () => {
  stopCamera();
  markAutoPromptHandled();
  isOpen.value = false;
};

const handleNotTravelling = () => {
  markAutoPromptHandled();
  setTravelModeLock(false);
  closeModal();
  if (route.path !== '/') {
    router.push('/');
  }
};

const handleDisconnectBusWifi = () => {
  setTravelModeLock(false);
  scannedSsid.value = '';
  scannedPassword.value = '';
  connectResult.value = null;
  closeModal();
};

const ensureAndroidCameraPermission = () => {
  return new Promise((resolve) => {
    const bridge = typeof window !== 'undefined' ? window.NioxEdgeNetwork : null;
    if (!bridge || typeof bridge.requestCameraPermission !== 'function') {
      resolve(true);
      return;
    }
    if (typeof bridge.hasCameraPermission === 'function' && bridge.hasCameraPermission()) {
      resolve(true);
      return;
    }
    const timer = setTimeout(() => {
      window.removeEventListener('niox-camera-permission-result', onPerm);
      resolve(false);
    }, 15000);
    const onPerm = (ev) => {
      clearTimeout(timer);
      window.removeEventListener('niox-camera-permission-result', onPerm);
      resolve(Boolean(ev?.detail?.granted));
    };
    window.addEventListener('niox-camera-permission-result', onPerm);
    bridge.requestCameraPermission();
  });
};

const startQrScanner = async () => {
  stopCamera();
  cameraError.value = '';
  scanStatus.value = '';

  const hasPerm = await ensureAndroidCameraPermission();
  if (!hasPerm) {
    cameraError.value = 'Camera permission denied. Use Upload QR Photo below.';
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraError.value = 'Camera unavailable. Use Upload QR Photo below.';
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    if (videoEl.value) {
      videoEl.value.srcObject = mediaStream;
      await videoEl.value.play();
    }
    isCameraActive.value = true;

    if (typeof window !== 'undefined' && 'BarcodeDetector' in window && !barcodeDetector) {
      try {
        barcodeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        barcodeDetector = null;
      }
    }

    scanInterval = setInterval(scanVideoFrame, 220);
  } catch {
    cameraError.value = 'Could not start camera. Use Upload QR Photo below.';
  }
};

const scanVideoFrame = async () => {
  const video = videoEl.value;
  const canvas = canvasEl.value;
  if (!video || !canvas || video.readyState < 2 || !video.videoWidth) return;

  const width = video.videoWidth;
  const height = video.videoHeight;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.drawImage(video, 0, 0, width, height);

  if (barcodeDetector) {
    try {
      const codes = await barcodeDetector.detect(canvas);
      if (codes && codes.length > 0 && codes[0].rawValue) {
        await handleDecodedQr(codes[0].rawValue);
        return;
      }
    } catch {
      barcodeDetector = null;
    }
  }

  try {
    const imgData = ctx.getImageData(0, 0, width, height);
    const decoded = jsQR(imgData.data, width, height, { inversionAttempts: 'dontInvert' });
    if (decoded && decoded.data) {
      await handleDecodedQr(decoded.data);
    }
  } catch {
    // Ignore frame decode error
  }
};

const handleQrImageUpload = async (event) => {
  const file = event?.target?.files?.[0];
  if (!file) return;
  cameraError.value = '';
  scanStatus.value = 'Connecting...';

  try {
    const img = new Image();
    const url = URL.createObjectURL(file);
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = url;
    });
    const canvas = canvasEl.value || document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const decoded = jsQR(imgData.data, canvas.width, canvas.height);
    if (decoded && decoded.data) {
      await handleDecodedQr(decoded.data);
    } else {
      cameraError.value = 'Invalid QR image. Please try again.';
      scanStatus.value = '';
    }
  } catch {
    cameraError.value = 'Failed to read QR image.';
    scanStatus.value = '';
  } finally {
    if (event?.target) event.target.value = '';
  }
};

const handleDecodedQr = async (rawText) => {
  const parsed = parseWifiQrPayload(rawText);
  if (!parsed) {
    cameraError.value = 'Not a NioxPlay Wi-Fi QR code.';
    return;
  }

  stopCamera();
  scannedSsid.value = parsed.ssid;
  scannedPassword.value = parsed.password || '';
  if (parsed.edgeIp && isValidIpv4(parsed.edgeIp)) {
    edgeIpInput.value = parsed.edgeIp;
  }
  if (parsed.busNumber) {
    localStorage.setItem('niox_bus_number', parsed.busNumber);
  }
  await connectToScannedWifi();
};

const connectToScannedWifi = async () => {
  const cleanIp = isValidIpv4(edgeIpInput.value) ? edgeIpInput.value.trim() : '192.168.1.2';
  setConfiguredEdgeIp(cleanIp);
  setTravelModeLock(true, cleanIp);
  const ssid = scannedSsid.value.trim();
  const password = scannedPassword.value;
  isConnecting.value = true;
  connectResult.value = null;
  scanStatus.value = 'Connecting to NioxPlay Free Wi-Fi...';

  const bridge = typeof window !== 'undefined' ? window.NioxEdgeNetwork : null;
  if (bridge && typeof bridge.connectToBusWifi === 'function') {
    try {
      bridge.connectToBusWifi(ssid, password, cleanIp);
      setTimeout(async () => {
        if (isConnecting.value) {
          const ok = await checkEdgeConnectivity(true);
          isConnecting.value = false;
          scanStatus.value = '';
          connectResult.value = ok
            ? { connected: true, message: 'Connected to NioxPlay Free Wi-Fi' }
            : { connected: false, message: 'Could not connect. Try scanning again.' };
        }
      }, 18000);
      return;
    } catch {
      // Fallback to direct probe
    }
  }

  if (password && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(password).catch(() => {});
  }
  const ok = await checkEdgeConnectivity(true);
  isConnecting.value = false;
  scanStatus.value = '';
  if (ok) {
    connectResult.value = { connected: true, message: 'Connected to NioxPlay Free Wi-Fi' };
    setTimeout(() => closeModal(), 900);
  } else {
    connectResult.value = { connected: false, message: 'Please connect to NioxPlay Free Wi-Fi and try again.' };
  }
};

const isTvOrNoCamera = () => {
  try {
    const bridge = typeof window !== 'undefined' ? window.NioxEdgeNetwork : null;
    if (bridge?.isAndroidTv?.()) return true;
    if (bridge && typeof bridge.hasCameraHardware === 'function' && !bridge.hasCameraHardware()) return true;
  } catch {}
  return /\b(AndroidTV|GoogleTV|SMART-TV|SmartTV|AFT[A-Z0-9]+|MIBOX|BRAVIA|SHIELD)\b/i.test(navigator.userAgent || '');
};

const goToScanner = () => {
  step.value = 'scanner';
  connectResult.value = null;
  cameraError.value = '';
  scanStatus.value = '';
  if (isTvOrNoCamera()) {
    connectToScannedWifi();
    return;
  }
  startQrScanner();
};

const openFromAnywhere = (ev) => {
  const startStep = ev?.detail?.step || 'scanner';
  if (isOpen.value && step.value === startStep) return;
  markAutoPromptHandled();
  edgeIpInput.value = getConfiguredEdgeIp();
  connectResult.value = null;
  cameraError.value = '';
  scanStatus.value = '';
  step.value = startStep;
  isOpen.value = true;
  if (startStep === 'scanner' && !connectionState.isEdgeReachable) {
    if (!isTvOrNoCamera()) {
      setTimeout(() => startQrScanner(), 80);
    }
  }
};

const onNativeWifiResult = async (ev) => {
  const detail = ev?.detail || {};
  isConnecting.value = false;
  scanStatus.value = '';
  await checkEdgeConnectivity(true);
  const ok = Boolean(detail.connected || isLocalBusConnected());
  connectResult.value = {
    connected: ok,
    message: ok ? 'Connected to NioxPlay Free Wi-Fi' : 'Could not connect. Try scanning again.'
  };
  if (ok) {
    setTimeout(() => closeModal(), 1000);
  }
};

onMounted(async () => {
  window.addEventListener('open-travel-wifi-modal', openFromAnywhere);
  window.addEventListener('niox-wifi-connect-result', onNativeWifiResult);

  const alreadyPrompted =
    hasAutoPromptedThisLaunch ||
    sessionStorage.getItem('niox_travel_auto_prompted') === '1' ||
    sessionStorage.getItem('niox_travel_dismissed') === '1';

  if (alreadyPrompted) {
    return;
  }

  hasAutoPromptedThisLaunch = true;
  sessionStorage.setItem('niox_travel_auto_prompted', '1');

  bootCheckTimer = setTimeout(async () => {
    bootCheckTimer = null;
    await checkEdgeConnectivity();
    if (!isLocalBusConnected() && !isOpen.value) {
      step.value = 'prompt';
      isOpen.value = true;
    }
  }, 650);
});

onUnmounted(() => {
  if (bootCheckTimer) {
    clearTimeout(bootCheckTimer);
    bootCheckTimer = null;
  }
  stopCamera();
  window.removeEventListener('open-travel-wifi-modal', openFromAnywhere);
  window.removeEventListener('niox-wifi-connect-result', onNativeWifiResult);
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div class="relative w-full max-w-sm rounded-2xl bg-[#0e121d] border border-white/15 shadow-[0_25px_70px_rgba(0,0,0,0.85)] overflow-hidden text-white">
        <!-- Header -->
        <div class="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-slate-950/70">
          <div class="flex items-center gap-2.5">
            <div
              :class="[
                'relative p-2 rounded-xl border',
                connectionState.isEdgeReachable
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                  : 'bg-blue-600/20 border-blue-500/30 text-blue-400'
              ]"
            >
              <Bus v-if="connectionState.isEdgeReachable" class="w-5 h-5" />
              <Wifi v-else class="w-5 h-5" />
              <span
                v-if="connectionState.isEdgeReachable"
                class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border border-[#0e121d] flex items-center justify-center"
              >
                <Check class="w-2.5 h-2.5 text-white" stroke-width="3" />
              </span>
            </div>
            <h2 class="text-sm font-black tracking-wide">
              Connect To NioxPlay Free WiFi
            </h2>
          </div>
          <button
            type="button"
            @click="closeModal"
            class="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Already Connected View -->
        <div v-if="connectionState.isEdgeReachable" class="p-6 text-center space-y-4">
          <div class="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center relative">
            <Bus class="w-8 h-8 text-emerald-400" />
            <span class="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-500 border-2 border-[#0e121d] flex items-center justify-center">
              <Check class="w-3.5 h-3.5 text-white" stroke-width="3" />
            </span>
          </div>
          <p class="text-sm font-extrabold text-emerald-300">Connected to NioxPlay Free Wi-Fi</p>
          <button
            type="button"
            @click="handleDisconnectBusWifi"
            class="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 transition-all"
          >
            Disconnect Bus Wi-Fi
          </button>
        </div>

        <!-- Launch Prompt -->
        <div v-else-if="step === 'prompt'" class="p-5 space-y-3">
          <button
            type="button"
            @click="goToScanner"
            class="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(59,130,246,0.35)] active:scale-[0.99] transition-all"
          >
            <QrCode class="w-4 h-4" />
            <span>Connect To NioxPlay Free WiFi</span>
          </button>

          <button
            type="button"
            @click="handleNotTravelling"
            class="w-full py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 font-bold text-sm transition-all"
          >
            Continue Without Wi-Fi
          </button>
        </div>

        <!-- Minimal QR Scanner View -->
        <div v-else class="p-5 space-y-3.5">
          <div class="relative rounded-xl overflow-hidden bg-black border border-white/15 aspect-square flex items-center justify-center">
            <video
              ref="videoEl"
              v-show="isCameraActive"
              class="w-full h-full object-cover"
              playsinline
              muted
            ></video>
            <canvas ref="canvasEl" class="hidden"></canvas>

            <div v-if="isCameraActive" class="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div class="w-48 h-48 border-2 border-blue-400/90 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"></div>
            </div>

            <div v-if="!isCameraActive" class="text-center p-4 space-y-2">
              <Camera class="w-8 h-8 text-gray-500 mx-auto" />
              <p class="text-xs text-gray-400">{{ cameraError || scanStatus || 'Initializing camera...' }}</p>
            </div>
          </div>

          <div
            v-if="connectResult"
            :class="[
              'p-3 rounded-xl border text-xs flex items-center gap-2',
              connectResult.connected
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
            ]"
          >
            <CheckCircle2 v-if="connectResult.connected" class="w-4 h-4 text-emerald-400 shrink-0" />
            <AlertCircle v-else class="w-4 h-4 text-amber-400 shrink-0" />
            <span>{{ connectResult.message }}</span>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="startQrScanner"
              class="flex-1 py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <RefreshCw class="w-3.5 h-3.5" />
              <span>Retry Camera</span>
            </button>

            <label class="flex-1 py-2.5 px-3 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload class="w-3.5 h-3.5" />
              <span>Upload QR</span>
              <input type="file" accept="image/*" capture="environment" class="hidden" @change="handleQrImageUpload" />
            </label>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
