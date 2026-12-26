import axios from 'axios';
import { reactive } from 'vue';
import { useToast } from './useToast';

// ================= HYBRID DUAL-MODE (EDGE-FIRST / CLOUD-FALLBACK) CONNECTIVITY ENGINE =================
// Mode 1: LOCAL_BUS_EDGE -> In-Bus Wi-Fi hardware box (100% Free Zero-Data Streaming)
// Mode 2: CLOUD_STREAMING -> Outside the bus via 4G/5G mobile data or home Wi-Fi (Cloudflare CDN)

export const getConfiguredEdgeIp = () => {
  if (typeof window === 'undefined') return '192.168.1.2';
  const stored = (localStorage.getItem('niox_edge_ip') || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  if (stored) return stored;
  if (window.NioxEdgeNetwork && typeof window.NioxEdgeNetwork.getEdgeIp === 'function') {
    try {
      const nativeIp = String(window.NioxEdgeNetwork.getEdgeIp() || '').trim();
      if (nativeIp) return nativeIp;
    } catch {}
  }
  return '192.168.1.2';
};

export const setConfiguredEdgeIp = (ip) => {
  const clean = String(ip || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  if (typeof window !== 'undefined' && clean) {
    localStorage.setItem('niox_edge_ip', clean);
    if (window.NioxEdgeNetwork && typeof window.NioxEdgeNetwork.setEdgeIp === 'function') {
      try {
        window.NioxEdgeNetwork.setEdgeIp(clean);
      } catch {}
    }
    checkEdgeConnectivity();
  }
  return clean;
};

export const isLocalEdgeOrigin = () => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  const port = window.location.port;
  const configuredIp = getConfiguredEdgeIp().toLowerCase();
  return (
    host === '192.168.1.2' ||
    host === configuredIp ||
    host === '192.168.4.1' ||
    host.endsWith('.lan') ||
    host.endsWith('.local') ||
    port === '8080' ||
    port === '8000' ||
    port === '3000'
  );
};

export const isTravelModeLocked = () => {
  if (typeof window === 'undefined') return false;
  if (localStorage.getItem('niox_travel_mode_lock') === '1') return true;
  if (window.NioxEdgeNetwork && typeof window.NioxEdgeNetwork.isTravelMode === 'function') {
    try {
      return Boolean(window.NioxEdgeNetwork.isTravelMode());
    } catch {}
  }
  return false;
};

const _initialLocalOrigin = isLocalEdgeOrigin() && typeof window !== 'undefined' ? window.location.origin : null;
const _initialConfiguredIp = getConfiguredEdgeIp();
const _initialTravelLocked = isTravelModeLocked();

export const connectionState = reactive({
  mode: _initialLocalOrigin ? 'LOCAL_BUS_EDGE' : (_initialTravelLocked ? 'TRAVEL_LOCKED_OFFLINE' : 'CLOUD_STREAMING'), // 'LOCAL_BUS_EDGE' | 'TRAVEL_LOCKED_OFFLINE' | 'CLOUD_STREAMING'
  isLocalBus: Boolean(_initialLocalOrigin || _initialTravelLocked),
  isEdgeReachable: Boolean(_initialLocalOrigin),
  travelLocked: _initialTravelLocked,
  apiBase: _initialLocalOrigin
    ? `${_initialLocalOrigin}/api/v1`
    : (_initialTravelLocked ? `http://${_initialConfiguredIp}/api/v1` : 'https://nioxplay.nioxon.cloud/api/v1'),
  mediaBase: _initialLocalOrigin || (_initialTravelLocked ? `http://${_initialConfiguredIp}` : 'https://cdn.nioxplay.com'),
  badge: _initialLocalOrigin
    ? '⚡ Onboard Bus Wi-Fi (Zero Mobile Data)'
    : (_initialTravelLocked ? `🔒 Bus IP Lock (${_initialConfiguredIp})` : '☁️ Cloud Streaming'),
  lastProbedAt: null
});

export const setTravelModeLock = (enabled, edgeIp = '') => {
  if (typeof window === 'undefined') return false;
  const cleanIp = edgeIp
    ? String(edgeIp).trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '')
    : getConfiguredEdgeIp();
  if (cleanIp) {
    localStorage.setItem('niox_edge_ip', cleanIp);
  }
  if (enabled) {
    localStorage.setItem('niox_travel_mode_lock', '1');
    connectionState.travelLocked = true;
    connectionState.isLocalBus = true;
    connectionState.mode = connectionState.isEdgeReachable ? 'LOCAL_BUS_EDGE' : 'TRAVEL_LOCKED_OFFLINE';
    connectionState.apiBase = `http://${cleanIp}/api/v1`;
    connectionState.mediaBase = `http://${cleanIp}`;
    connectionState.badge = connectionState.isEdgeReachable
      ? `🔒 Bus Wi-Fi (${cleanIp})`
      : `🔒 Bus IP Lock (${cleanIp})`;
    if (window.NioxEdgeNetwork) {
      try {
        window.NioxEdgeNetwork.setEdgeIp?.(cleanIp);
        window.NioxEdgeNetwork.setTravelMode?.(true);
      } catch {}
    }
  } else {
    localStorage.removeItem('niox_travel_mode_lock');
    connectionState.travelLocked = false;
    if (window.NioxEdgeNetwork) {
      try {
        window.NioxEdgeNetwork.disconnectBusWifi?.();
      } catch {}
    }
  }
  window.dispatchEvent(new CustomEvent('niox-edge-status-changed', {
    detail: { isLocalBus: connectionState.isLocalBus, travelLocked: connectionState.travelLocked, apiBase: connectionState.apiBase }
  }));
  checkEdgeConnectivity(true);
  return Boolean(enabled);
};

let edgeCheckPromise = null;

/**
 * ⚡ Probes candidate local in-bus hardware box endpoints cleanly (deduplicated)
 */
export const checkEdgeConnectivity = async (force = false) => {
  if (typeof window === 'undefined') return false;
  if (!force && edgeCheckPromise) return edgeCheckPromise;

  const runProbe = async () => {
    const wasLocal = connectionState.isLocalBus;
    const host = window.location.hostname.toLowerCase();
    const protocol = window.location.protocol;
    const isNative = Boolean(
      (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
      protocol === 'capacitor:' ||
      protocol === 'ionic:'
    );
    const isCloudHost = host === 'nioxplay.com' || host.endsWith('.nioxplay.com') || host.endsWith('.nioxon.cloud') || host.endsWith('.nioxon.ink');

    // Browsers strictly block Mixed Content (HTTPS page probing plain HTTP 192.168.x.x).
    if (!isNative && protocol === 'https:' && isCloudHost) {
      connectionState.mode = 'CLOUD_STREAMING';
      connectionState.isLocalBus = false;
      connectionState.apiBase = 'https://nioxplay.nioxon.cloud/api/v1';
      connectionState.mediaBase = 'https://cdn.nioxplay.com';
      connectionState.badge = '☁️ NioxPlay Cloud';
      connectionState.lastProbedAt = Date.now();
      return false;
    }

    const configuredEdgeIp = getConfiguredEdgeIp();
    const travelLocked = isTravelModeLocked();
    const isLocalEdgeHost = host === '192.168.1.2' || host === configuredEdgeIp || host === '192.168.4.1' || host.endsWith('.lan') || host.endsWith('.local');
    const isHttpsBrowser = !isNative && protocol === 'https:';
    const candidateEdgeEndpoints = [
      ...(isLocalEdgeHost ? [`${window.location.origin}/api/v1/ping`] : []),
      ...(isHttpsBrowser
        ? [`https://${configuredEdgeIp}/api/v1/ping`, 'https://nioxplay.lan/api/v1/ping']
        : [
            `http://${configuredEdgeIp}/api/v1/ping`,
            'http://192.168.1.2/api/v1/ping',
            `http://${configuredEdgeIp}:3000/api/v1/ping`,
            'http://nioxplay.lan/api/v1/ping',
            'http://nioxplay.local/api/v1/ping',
            'http://192.168.4.1/api/v1/ping'
          ])
    ];

    // Give native Android WifiNetworkCallback a brief moment to bind process to offline Wi-Fi on cold launch
    if (isNative && window.NioxEdgeNetwork && typeof window.NioxEdgeNetwork.isBoundToEdgeWifi === 'function') {
      try {
        if (!window.NioxEdgeNetwork.isBoundToEdgeWifi()) {
          window.NioxEdgeNetwork.rebindWifi?.();
          await new Promise((r) => setTimeout(r, 220));
        }
      } catch {}
    }

    for (const endpoint of candidateEdgeEndpoints) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), isNative ? 1800 : 1200);

        const res = await fetch(endpoint, {
          method: 'GET',
          signal: controller.signal,
          cache: 'no-store'
        });
        clearTimeout(timeoutId);

        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const rootOrigin = endpoint.replace(/\/api\/v1\/ping$/, '');
          connectionState.mode = 'LOCAL_BUS_EDGE';
          connectionState.isLocalBus = true;
          connectionState.isEdgeReachable = true;
          connectionState.travelLocked = travelLocked;
          connectionState.apiBase = `${rootOrigin}/api/v1`;
          connectionState.mediaBase = rootOrigin;
          connectionState.badge = travelLocked
            ? `🔒 Bus Wi-Fi (${configuredEdgeIp} Only)`
            : '⚡ Onboard Bus Wi-Fi (Zero Mobile Data)';
          connectionState.lastProbedAt = Date.now();
          if (!wasLocal || connectionState.apiBase !== `${rootOrigin}/api/v1`) {
            window.dispatchEvent(new CustomEvent('niox-edge-status-changed', { detail: { isLocalBus: true, travelLocked, apiBase: connectionState.apiBase } }));
          }
          return true;
        }
      } catch {
        // Continue to next probe
      }
    }

    // Strict Travel Mode Lock: NEVER fall back to Cloud/Mobile Data when passenger locked to Bus EAP IP
    if (travelLocked) {
      const strictOrigin = `http://${configuredEdgeIp}`;
      connectionState.mode = 'TRAVEL_LOCKED_OFFLINE';
      connectionState.isLocalBus = true;
      connectionState.isEdgeReachable = false;
      connectionState.travelLocked = true;
      connectionState.apiBase = `${strictOrigin}/api/v1`;
      connectionState.mediaBase = strictOrigin;
      connectionState.badge = `🔒 Bus IP Lock (${configuredEdgeIp})`;
      connectionState.lastProbedAt = Date.now();
      window.dispatchEvent(new CustomEvent('niox-edge-status-changed', { detail: { isLocalBus: true, travelLocked: true, isEdgeReachable: false, apiBase: connectionState.apiBase } }));
      return false;
    }

    // Fallback to Cloud mode
    connectionState.mode = 'CLOUD_STREAMING';
    connectionState.isLocalBus = false;
    connectionState.isEdgeReachable = false;
    connectionState.travelLocked = false;
    connectionState.apiBase = 'https://nioxplay.nioxon.cloud/api/v1';
    connectionState.mediaBase = 'https://cdn.nioxplay.com';
    connectionState.badge = '☁️ NioxPlay Cloud';
    connectionState.lastProbedAt = Date.now();
    if (wasLocal) {
      window.dispatchEvent(new CustomEvent('niox-edge-status-changed', { detail: { isLocalBus: false, travelLocked: false, apiBase: connectionState.apiBase } }));
    }
    return false;
  };

  edgeCheckPromise = runProbe().finally(() => {
    edgeCheckPromise = null;
  });
  return edgeCheckPromise;
};

export const ensureEdgeConnectivity = async () => {
  if (connectionState.lastProbedAt && (Date.now() - connectionState.lastProbedAt) < 15000) {
    return connectionState.isLocalBus;
  }
  return checkEdgeConnectivity();
};

// Auto-run discovery on app start & network/native bind changes
if (typeof window !== 'undefined') {
  checkEdgeConnectivity();
  window.addEventListener('online', () => checkEdgeConnectivity(true));
  window.addEventListener('niox-edge-bound', () => checkEdgeConnectivity(true));
}

/**
 * 🚌 Determines if the app is genuinely connected to an onboard Bus Wi-Fi local server
 * Strictly returns true ONLY when pinging candidate local IP/URL succeeds
 */
export const isLocalBusConnected = () => {
  return Boolean(
    connectionState.isEdgeReachable ||
    (connectionState.isLocalBus && connectionState.mode === 'LOCAL_BUS_EDGE') ||
    isLocalEdgeOrigin()
  );
};

/**
 * 📡 Returns authoritative network context for telemetry, ad impressions, and content views
 * Ensures ads and content are considered running on local bus server ONLY when connected via Wi-Fi to local IP/URL.
 * Otherwise, strictly attributes to 'web_online' and forces bus_id / seat_number to null.
 */
export const getNetworkContext = () => {
  const isLocal = isLocalBusConnected();
  return {
    is_local_bus: isLocal,
    delivery_channel: isLocal ? 'bus_transit' : 'web_online',
    network_type: isLocal ? 'bus_local' : 'cloud_web',
    bus_id: isLocal ? (localStorage.getItem('niox_bus_id') || null) : null,
    bus_number: isLocal ? (localStorage.getItem('niox_bus_number') || null) : null,
    seat_number: isLocal ? (localStorage.getItem('niox_seat_number') || localStorage.getItem('seat_number') || null) : null,
  };
};

export const getBaseUrl = () => {
  if (isTravelModeLocked()) {
    if (connectionState.isLocalBus && connectionState.apiBase && !connectionState.apiBase.includes('nioxplay.com') && !connectionState.apiBase.includes('nioxon.cloud')) {
      return connectionState.apiBase;
    }
    return `http://${getConfiguredEdgeIp()}/api/v1`;
  }

  if (connectionState.isLocalBus && connectionState.apiBase && !connectionState.apiBase.includes('nioxplay.com')) {
    return connectionState.apiBase;
  }

  if (typeof window !== 'undefined') {
    // 1. Native Mobile App (Capacitor Android / iOS) -> Always live Cloud OTT API unless connected to in-bus edge Wi-Fi
    const isNative = Boolean(
      (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
      window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'ionic:' ||
      (window.location.hostname === 'localhost' && !import.meta.env.DEV)
    );
    if (isNative) {
      return 'https://nioxplay.nioxon.cloud/api/v1';
    }

    const host = window.location.hostname.toLowerCase();
    const port = window.location.port;

    // 2. Direct browser access to in-bus local captive box
    if (port === '8080' || port === '8000' || port === '3000' || host === '192.168.4.1' || host === '192.168.1.2' || host.endsWith('.lan') || host === 'nioxplay.local') {
      return `${window.location.origin}/api/v1`;
    }

    // 3. Production online cloud streaming (nioxplay.com / nioxon.cloud)
    if (
      host === 'nioxplay.com' ||
      host.endsWith('.nioxplay.com') ||
      host.endsWith('.nioxon.cloud') ||
      host.endsWith('.nioxon.ink')
    ) {
      return 'https://nioxplay.nioxon.cloud/api/v1';
    }

    // 4. Local dev environments (e.g. localhost, *.test) only in DEV mode
    if (import.meta.env.DEV) {
      const envUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL;
      if (envUrl && (envUrl.includes('localhost') || envUrl.includes('.test') || envUrl.includes('127.0.0.1'))) {
        return envUrl.replace(/\/+$/, '');
      }
      return 'https://ott-api.test/api/v1';
    }
  }

  const envUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl.replace(/\/+$/, '');

  return 'https://nioxplay.nioxon.cloud/api/v1';
};

// Helper for media/image/video asset URLs (switches between local NVMe SSD and Cloudflare CDN)
export const resolveMediaUrl = (path) => {
  if (!path) return '/assets/placeholder.png';

  const rawStr = String(path).trim();
  if (!rawStr) return '/assets/placeholder.png';

  // Keep bundled static assets intact (e.g. /assets/placeholder.png)
  if (rawStr.startsWith('/assets/') || rawStr.startsWith('assets/')) {
    return rawStr.startsWith('/') ? rawStr : `/${rawStr}`;
  }

  // Unwrap broken double-URLs emitted by legacy backend URL::to('/' . 'https://...')
  const doubleMatch = rawStr.match(/^https?:\/\/[^\/]+\/(https?:\/\/.*)$/i);
  path = doubleMatch ? doubleMatch[1] : rawStr;

  // If already full HTTP/HTTPS URL
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:') || path.startsWith('data:')) {
    // When on in-bus offline Wi-Fi, map cloud CDN/Backblaze/.lan URLs to the active local bus box (http://192.168.1.2/...)
    if (connectionState.isLocalBus && connectionState.mediaBase && !path.startsWith('blob:') && !path.startsWith('data:')) {
      try {
        const parsed = new URL(path);
        const host = parsed.hostname.toLowerCase();
        const pathname = parsed.pathname.replace(/^\/+/, '');
        const edgeHost = new URL(connectionState.mediaBase).hostname.toLowerCase();

        if (host.includes('backblazeb2.com')) {
          const parts = pathname.split(/\/?niox-main-bucket\//);
          const rel = parts.length > 1 ? parts[1].replace(/^\/+/, '') : pathname;
          const prefix = /^(storage|hls|media|api\/v1)\//i.test(rel) ? rel : `storage/${rel}`;
          return `${connectionState.mediaBase}/${prefix}`;
        }

        const isKnownEcosystemOrEdgeHost =
          host === 'cdn.nioxplay.com' ||
          host.endsWith('.nioxon.cloud') ||
          host.endsWith('.nioxplay.com') ||
          host.endsWith('.nioxplay.lan') ||
          host === 'nioxplay.lan' ||
          host === 'nioxplay.local' ||
          host === 'ott-api.test' ||
          (host.startsWith('192.168.') && host !== edgeHost);

        if (isKnownEcosystemOrEdgeHost) {
          const mappedPath = /^(storage|hls|media|api\/v1)\//i.test(pathname)
            ? pathname
            : `storage/${pathname}`;
          return `${connectionState.mediaBase}/${mappedPath}${parsed.search || ''}`;
        }
      } catch {
        // Fallback to raw path
      }
    }

    // If Backblaze raw URL on cloud web, rewrite to Cloudflare CDN
    if (path.includes('backblazeb2.com')) {
      const parts = path.split(/\/niox-main-bucket\//);
      if (parts.length > 1) {
        return `https://cdn.nioxplay.com/${parts[1].replace(/^\/+/, '')}`;
      }
    }
    return path;
  }

  const cleanPath = path.replace(/^\/+/, '');

  // If connected to local bus box, stream directly from onboard SSD
  if (connectionState.isLocalBus && connectionState.mediaBase) {
    return `${connectionState.mediaBase}/${cleanPath}`;
  }

  // If ads or creatives path when not on bus box, always fetch from Backblaze B2 CDN
  if (cleanPath.startsWith('ads/') || cleanPath.startsWith('creatives/')) {
    const s3Path = cleanPath.startsWith('creatives/') ? 'ads/' + cleanPath.slice(10) : cleanPath;
    return `https://cdn.nioxplay.com/${s3Path}`;
  }
  
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    const port = window.location.port;

    if (port === '8080' || port === '8000' || port === '3000' || host === '192.168.4.1' || host === '192.168.1.2' || host.endsWith('.lan') || host === 'nioxplay.local') {
      return `${window.location.origin}/${cleanPath}`;
    }

    if (host.includes('nioxplay.com') || host.includes('nioxon.cloud')) {
      return `https://cdn.nioxplay.com/${cleanPath}`;
    }
  }

  // Live Cloud fallback: default all media assets to Backblaze CDN
  return `https://cdn.nioxplay.com/${cleanPath}`;
};

const apiClient = axios.create({
  baseURL: getBaseUrl(),
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  }
});

// Request Interceptor: Ensure edge discovery ran on startup, then attach Bearer Token & dynamic baseURL
apiClient.interceptors.request.use(async (config) => {
  if (connectionState.lastProbedAt === null || edgeCheckPromise) {
    await ensureEdgeConnectivity().catch(() => false);
  }
  config.baseURL = getBaseUrl();
  const storedUser = localStorage.getItem('niox_user');
  if (storedUser) {
    const user = JSON.parse(storedUser);
    if (user && user.token) {
      config.headers.Authorization = `Bearer ${user.token}`;
    }
  }
  return config;
}, (error) => Promise.reject(error));

// Response Interceptor: Auto-failover to Local Bus Server on network error before alerting user
apiClient.interceptors.response.use((response) => {
  return response;
}, async (error) => {
  const { showToast } = useToast();

  if (!error.response && error.config && !error.config._edgeRetried) {
    error.config._edgeRetried = true;
    const prevBase = error.config.baseURL || getBaseUrl();
    const ok = await checkEdgeConnectivity(true);
    const nextBase = getBaseUrl();
    if (ok || nextBase !== prevBase) {
      error.config.baseURL = nextBase;
      return apiClient.request(error.config);
    }
  }

  if (error.response) {
    if (error.response.status === 401) {
      localStorage.removeItem('niox_user');
      window.location.href = '/login'; // Redirect unauthenticated users
    } else if (!error.config?.skipNetworkToast) {
      showToast(error.response.data?.message || 'An API error occurred', 'error');
    }
  } else if (!error.config?.skipNetworkToast) {
    if (isTravelModeLocked()) {
      showToast(`Bus Wi-Fi Lock (${getConfiguredEdgeIp()}): Connect to Bus EAP Wi-Fi or exit Travel Mode.`, 'error');
    } else {
      showToast('Network error, please try again.', 'error');
    }
  }

  return Promise.reject(error);
});

/**
 * Helper function to handle the NioxPlay API requests.
 * 
 * @param {string} endpoint - The API endpoint (e.g., '/home')
 * @param {object} payloadObj - The javascript object to be sent
 * @returns {Promise<any>}
 */
export const postNioxData = async (endpoint, payloadObj = {}) => {
  const response = await apiClient.post(endpoint, payloadObj);
  return response.data;
};

export const getNioxData = async (endpoint, params = {}) => {
  const response = await apiClient.get(endpoint, { params });
  return response.data;
};

export default apiClient;