<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import jsQR from 'jsqr';
import {
  Bus, QrCode, Wifi, X, SlidersHorizontal, Camera, Upload,
  CheckCircle2, AlertCircle, RefreshCw, Copy, ArrowRight
} from 'lucide-vue-next';
import {
  connectionState,
  checkEdgeConnectivity,
  isLocalBusConnected,
  getConfiguredEdgeIp,
  setConfiguredEdgeIp
} from '@/store/api';
import { parseWifiQrPayload, isValidIpv4 } from '@/utils/wifiQr';

const router = useRouter();
const route = useRoute();

const isOpen = ref(false);
const step = ref('prompt'); // 'prompt' | 'scanner'
const showAdvance = ref(false);
const dontAskOnLaunch = ref(false);
const askOnLaunch = ref(true);

// QR Camera & Scanner State
const videoEl = ref(null);
const canvasEl = ref(null);
const isCameraActive = ref(false);
const cameraError = ref('');
const scanStatus = ref('');
const isConnecting = ref(false);
const connectResult = ref(null); // { connected: boolean, message: string }

// Advance / Scanned Wi-Fi fields
const scannedSsid = ref('');
const scannedPassword = ref('');
const edgeIpInput = ref(getConfiguredEdgeIp());

let mediaStream = null;
let scanInterval = null;
let barcodeDetector = null;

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
  isOpen.value = false;
};

const handleNotTravelling = () => {
  sessionStorage.setItem('niox_travel_dismissed', '1');
  if (dontAskOnLaunch.value) {
    localStorage.setItem('niox_skip_travel_prompt', '1');
    askOnLaunch.value = false;
  }
  closeModal();
  if (route.path !== '/') {
    router.push('/');
  }
};

const toggleAskOnLaunch = () => {
  if (askOnLaunch.value) {
    localStorage.removeItem('niox_skip_travel_prompt');
  } else {
    localStorage.setItem('niox_skip_travel_prompt', '1');
  }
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
  scanStatus.value = 'Starting camera...';

  const hasPerm = await ensureAndroidCameraPermission();
  if (!hasPerm) {
    cameraError.value = 'Camera permission denied. Allow camera access or use Advance Options / QR photo upload below.';
    scanStatus.value = '';
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraError.value = 'Live camera is unavailable in this browser. Use QR Photo Upload or Advance Options below.';
    scanStatus.value = '';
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
    scanStatus.value = 'Point camera at the Bus EAP Wi-Fi QR code...';

    if (typeof window !== 'undefined' && 'BarcodeDetector' in window && !barcodeDetector) {
      try {
        barcodeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        barcodeDetector = null;
      }
    }

    scanInterval = setInterval(scanVideoFrame, 220);
  } catch (err) {
    cameraError.value = err?.message || 'Could not start camera. Try uploading a QR photo or entering SSID manually.';
    scanStatus.value = '';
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
  scanStatus.value = 'Reading QR image...';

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
      cameraError.value = 'No valid QR code found in the selected image.';
      scanStatus.value = '';
    }
  } catch {
    cameraError.value = 'Failed to read the selected QR image.';
    scanStatus.value = '';
  } finally {
    if (event?.target) event.target.value = '';
  }
};

const handleDecodedQr = async (rawText) => {
  const parsed = parseWifiQrPayload(rawText);
  if (!parsed) {
    scanStatus.value = 'QR scanned, but it is not a Wi-Fi QR code. Try the EAP Wi-Fi QR.';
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
  scanStatus.value = `Found Bus Wi-Fi: ${parsed.ssid}`;
  await connectToScannedWifi();
};

const connectToScannedWifi = async () => {
  const cleanIp = String(edgeIpInput.value || '192.168.1.2').trim();
  if (!isValidIpv4(cleanIp)) {
    connectResult.value = { connected: false, message: 'Enter a valid IPv4 Bus Server IP (default 192.168.1.2).' };
    showAdvance.value = true;
    return;
  }

  setConfiguredEdgeIp(cleanIp);
  const ssid = scannedSsid.value.trim();
  const password = scannedPassword.value;
  isConnecting.value = true;
  connectResult.value = null;

  const bridge = typeof window !== 'undefined' ? window.NioxEdgeNetwork : null;
  if (bridge && typeof bridge.connectToBusWifi === 'function') {
    try {
      bridge.connectToBusWifi(ssid, password, cleanIp);
      // Result arrives via 'niox-wifi-connect-result' window event (with 18s safety timeout)
      setTimeout(async () => {
        if (isConnecting.value) {
          const ok = await checkEdgeConnectivity();
          isConnecting.value = false;
          connectResult.value = ok
            ? { connected: true, message: `Connected to Bus Server (${cleanIp}) — 0-Data Streaming Ready!` }
            : { connected: false, message: `Waiting on Wi-Fi '${ssid || cleanIp}'. Connect in phone Wi-Fi settings and tap Re-Verify.` };
        }
      }, 18000);
      return;
    } catch {
      // Fallback to manual verify
    }
  }

  // Web / iOS browser path: copy Wi-Fi password if provided, and probe local server IP
  if (password && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(password).catch(() => {});
  }
  const ok = await checkEdgeConnectivity();
  isConnecting.value = false;
  if (ok) {
    connectResult.value = { connected: true, message: `Connected to Bus Server (${cleanIp}) — 0-Data Streaming Ready!` };
    setTimeout(() => closeModal(), 1100);
  } else {
    showAdvance.value = true;
    connectResult.value = {
      connected: false,
      message: ssid
        ? `Join Wi-Fi "${ssid}"${password ? ' (password copied)' : ''} in your phone settings, then tap Verify Connection.`
        : `Bus Server ${cleanIp} not reachable yet. Connect to the EAP Wi-Fi and tap Verify Connection.`
    };
  }
};

const verifyBusServerNow = async () => {
  const cleanIp = String(edgeIpInput.value || '192.168.1.2').trim();
  if (!isValidIpv4(cleanIp)) {
    connectResult.value = { connected: false, message: 'Invalid IPv4 address.' };
    return;
  }
  setConfiguredEdgeIp(cleanIp);
  isConnecting.value = true;
  if (window.NioxEdgeNetwork && typeof window.NioxEdgeNetwork.rebindWifi === 'function') {
    window.NioxEdgeNetwork.rebindWifi();
  }
  const ok = await checkEdgeConnectivity();
  isConnecting.value = false;
  if (ok) {
    connectResult.value = { connected: true, message: `Connected to Bus Server (${cleanIp}) — 0-Data Streaming Ready!` };
    setTimeout(() => closeModal(), 1000);
  } else {
    connectResult.value = { connected: false, message: `Bus Server (${cleanIp}) still unreachable on Wi-Fi.` };
  }
};

const copyPassword = async () => {
  if (!scannedPassword.value) return;
  try {
    await navigator.clipboard.writeText(scannedPassword.value);
    scanStatus.value = 'Wi-Fi password copied!';
  } catch {}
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
  if (isTvOrNoCamera()) {
    showAdvance.value = true;
    scanStatus.value = 'TV Mode: Enter Bus Server IP (default 192.168.1.2) or connect via TV Wi-Fi settings.';
    return;
  }
  startQrScanner();
};

const openFromAnywhere = (ev) => {
  const startStep = ev?.detail?.step || 'scanner';
  askOnLaunch.value = localStorage.getItem('niox_skip_travel_prompt') !== '1';
  edgeIpInput.value = getConfiguredEdgeIp();
  connectResult.value = null;
  step.value = startStep;
  isOpen.value = true;
  if (startStep === 'scanner') {
    if (isTvOrNoCamera()) {
      showAdvance.value = true;
      scanStatus.value = 'TV Mode: Enter Bus Server IP (default 192.168.1.2) or connect via TV Wi-Fi settings.';
    } else {
      setTimeout(() => startQrScanner(), 80);
    }
  }
};

const onNativeWifiResult = async (ev) => {
  const detail = ev?.detail || {};
  isConnecting.value = false;
  await checkEdgeConnectivity();
  connectResult.value = {
    connected: Boolean(detail.connected || isLocalBusConnected()),
    message: detail.message || (detail.connected ? 'Connected to Bus Server!' : 'Could not reach Bus Server.')
  };
  if (connectResult.value.connected) {
    setTimeout(() => closeModal(), 1200);
  }
};

onMounted(async () => {
  window.addEventListener('open-travel-wifi-modal', openFromAnywhere);
  window.addEventListener('niox-wifi-connect-result', onNativeWifiResult);

  askOnLaunch.value = localStorage.getItem('niox_skip_travel_prompt') !== '1';
  const skipPrompt = localStorage.getItem('niox_skip_travel_prompt') === '1';
  const dismissedThisSession = sessionStorage.getItem('niox_travel_dismissed') === '1';

  // Wait briefly for startup checkEdgeConnectivity() probe so passengers already on bus Wi-Fi aren't interrupted
  setTimeout(async () => {
    await checkEdgeConnectivity();
    if (!isLocalBusConnected() && !skipPrompt && !dismissedThisSession && !isOpen.value) {
      step.value = 'prompt';
      isOpen.value = true;
    }
  }, 650);
});

onUnmounted(() => {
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
      <div class="relative w-full max-w-md rounded-2xl bg-[#0e121d] border border-white/15 shadow-[0_25px_70px_rgba(0,0,0,0.85)] overflow-hidden text-white">
        <!-- Header -->
        <div class="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-slate-950/70">
          <div class="flex items-center gap-2.5">
            <div class="p-2 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400">
              <Bus v-if="step === 'prompt'" class="w-5 h-5" />
              <QrCode v-else class="w-5 h-5" />
            </div>
            <div>
              <h2 class="text-sm font-black tracking-wide">
                {{ step === 'prompt' ? 'Travel Mode Check' : 'Scan Bus EAP Wi-Fi QR' }}
              </h2>
              <p class="text-[11px] text-gray-400">
                {{ connectionState.isLocalBus ? `Connected • ${edgeIpInput}` : 'Zero-Data In-Bus Wi-Fi Setup' }}
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="handleNotTravelling"
            class="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Step 1: Launch Prompt ("Are You Travelling?") -->
        <div v-if="step === 'prompt'" class="p-5 space-y-4">
          <div class="p-4 rounded-xl bg-gradient-to-br from-blue-600/15 via-indigo-600/10 to-emerald-500/10 border border-blue-500/25">
            <p class="text-base font-extrabold text-white">Are You Travelling on a Bus?</p>
            <p class="text-xs text-gray-300 mt-1.5 leading-relaxed">
              Scan the bus EAP Wi-Fi QR code to stream HD movies for free with <strong>0% Mobile Data</strong>, while WhatsApp, UPI &amp; other apps keep using your Mobile Data.
            </p>
          </div>

          <div class="space-y-2.5">
            <button
              type="button"
              @click="goToScanner"
              class="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(59,130,246,0.35)] active:scale-[0.99] transition-all"
            >
              <QrCode class="w-4 h-4" />
              <span>Yes, I'm Travelling (Scan Wi-Fi QR)</span>
            </button>

            <button
              type="button"
              @click="handleNotTravelling"
              class="w-full py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 font-bold text-sm flex items-center justify-center gap-2 transition-all"
            >
              <span>No, Go to Home</span>
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>

          <label class="flex items-center gap-2 text-xs text-gray-400 cursor-pointer pt-1">
            <input v-model="dontAskOnLaunch" type="checkbox" class="rounded border-white/20 bg-slate-900 text-blue-500" />
            <span>Don't ask again on app launch (always available from top Wi-Fi icon)</span>
          </label>
        </div>

        <!-- Step 2: QR Scanner & Advance Options -->
        <div v-else class="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <!-- Camera Viewport -->
          <div class="relative rounded-xl overflow-hidden bg-black border border-white/15 aspect-video flex items-center justify-center">
            <video
              ref="videoEl"
              v-show="isCameraActive"
              class="w-full h-full object-cover"
              playsinline
              muted
            ></video>
            <canvas ref="canvasEl" class="hidden"></canvas>

            <!-- Scan Reticle -->
            <div v-if="isCameraActive" class="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div class="w-44 h-44 border-2 border-blue-400/90 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"></div>
            </div>

            <div v-if="!isCameraActive" class="text-center p-4 space-y-2">
              <Camera class="w-8 h-8 text-gray-500 mx-auto" />
              <p class="text-xs text-gray-400">{{ cameraError || scanStatus || 'Camera inactive' }}</p>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2">
            <button
              type="button"
              @click="startQrScanner"
              class="flex-1 py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <RefreshCw class="w-3.5 h-3.5" />
              <span>{{ isCameraActive ? 'Restart Camera' : 'Start Camera' }}</span>
            </button>

            <label class="flex-1 py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload class="w-3.5 h-3.5" />
              <span>Scan QR Photo</span>
              <input type="file" accept="image/*" capture="environment" class="hidden" @change="handleQrImageUpload" />
            </label>
          </div>

          <p v-if="scanStatus" class="text-xs text-blue-300 text-center">{{ scanStatus }}</p>

          <!-- Connection Result Alert -->
          <div
            v-if="connectResult"
            :class="[
              'p-3 rounded-xl border text-xs flex items-start gap-2',
              connectResult.connected
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
            ]"
          >
            <CheckCircle2 v-if="connectResult.connected" class="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <AlertCircle v-else class="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{{ connectResult.message }}</span>
          </div>

          <!-- Advance Options Toggle -->
          <button
            type="button"
            @click="showAdvance = !showAdvance"
            class="w-full py-2 px-3 rounded-xl bg-slate-900/80 border border-white/10 text-xs font-bold text-gray-300 flex items-center justify-between hover:border-blue-500/40"
          >
            <span class="flex items-center gap-2">
              <SlidersHorizontal class="w-3.5 h-3.5 text-blue-400" />
              <span>Advance Options (Manual Wi-Fi / Server IP)</span>
            </span>
            <span class="text-[11px] text-blue-400">{{ showAdvance ? 'Hide' : 'Configure' }}</span>
          </button>

          <div v-if="showAdvance || scannedSsid" class="p-3.5 rounded-xl bg-slate-950/80 border border-white/10 space-y-3">
            <div>
              <label class="block text-[11px] font-bold text-gray-400 mb-1">EAP Wi-Fi SSID</label>
              <input
                v-model="scannedSsid"
                type="text"
                placeholder="e.g. NioxPlay-Bus"
                class="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label class="block text-[11px] font-bold text-gray-400 mb-1">Wi-Fi Password (blank if Open)</label>
              <div class="flex gap-2">
                <input
                  v-model="scannedPassword"
                  type="text"
                  placeholder="Optional password"
                  class="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                />
                <button
                  v-if="scannedPassword"
                  type="button"
                  @click="copyPassword"
                  class="px-2.5 rounded-lg bg-white/5 border border-white/10 text-xs text-gray-300 hover:text-white"
                  title="Copy Password"
                >
                  <Copy class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label class="block text-[11px] font-bold text-gray-400 mb-1">Local Bus Server IP</label>
              <input
                v-model="edgeIpInput"
                type="text"
                placeholder="192.168.1.2"
                class="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <label class="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
              <input
                v-model="askOnLaunch"
                @change="toggleAskOnLaunch"
                type="checkbox"
                class="rounded border-white/20 bg-slate-900 text-blue-500"
              />
              <span>Ask "Are you travelling?" when opening app</span>
            </label>

            <div class="flex gap-2 pt-1">
              <button
                type="button"
                :disabled="isConnecting"
                @click="connectToScannedWifi"
                class="flex-1 py-2.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Wifi class="w-3.5 h-3.5" />
                <span>{{ isConnecting ? 'Connecting...' : 'Connect EAP Wi-Fi' }}</span>
              </button>
              <button
                type="button"
                :disabled="isConnecting"
                @click="verifyBusServerNow"
                class="py-2.5 px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold"
              >
                Verify IP
              </button>
            </div>
          </div>

          <div class="flex justify-between items-center pt-1">
            <button
              type="button"
              @click="step = 'prompt'; stopCamera()"
              class="text-xs text-gray-400 hover:text-white"
            >
              ← Back
            </button>
            <button
              type="button"
              @click="handleNotTravelling"
              class="text-xs font-bold text-gray-300 hover:text-white"
            >
              Skip to Home →
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
