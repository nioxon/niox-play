import axios from 'axios';

const isNativeCapacitor = () => {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  return Boolean(
    (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
    proto === 'capacitor:' ||
    proto === 'ionic:'
  );
};

export const isDevEcosystem = () => {
  if (typeof window === 'undefined' || isNativeCapacitor()) return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.test')
  );
};

export const getMasterApiBase = () => {
  if (isDevEcosystem()) {
    return (import.meta.env.VITE_MASTER_API_URL || 'https://nioxapi.test/api/v1').replace(/\/+$/, '');
  }
  return 'https://master-api.nioxon.cloud/api/v1';
};

export const getEcosystemBaseUrl = (targetApp) => {
  const dev = isDevEcosystem();
  const key = String(targetApp || '').toLowerCase();

  switch (key) {
    case 'takebus':
    case 'tickets':
    case 'passenger':
      return dev
        ? (import.meta.env.VITE_TAKEBUS_URL || 'https://niox-tickets.test').replace(/\/+$/, '')
        : 'https://takebus.in';
    case 'nioxplay':
    case 'ott':
      return dev
        ? (import.meta.env.VITE_NIOXPLAY_URL || 'https://nioxplayapp.test').replace(/\/+$/, '')
        : 'https://nioxplay.com';
    case 'ads':
    case 'advertiser':
      return dev
        ? (import.meta.env.VITE_ADS_URL || 'https://ads-app.test').replace(/\/+$/, '')
        : 'https://ads.nioxplay.com';
    case 'creator':
    case 'creators':
      return dev
        ? (import.meta.env.VITE_CREATORS_URL || 'https://creators-app.test').replace(/\/+$/, '')
        : 'https://creators.nioxplay.com';
    case 'restaurant':
    case 'foodstop':
      return dev
        ? (import.meta.env.VITE_RESTAURANT_URL || 'https://niox-restaurant.test').replace(/\/+$/, '')
        : 'https://restaurants.takebus.in';
    case 'partner':
    case 'busowner':
    case 'operator':
      return dev
        ? (import.meta.env.VITE_PARTNER_URL || 'https://niox-bus-operator.test').replace(/\/+$/, '')
        : 'https://partners.takebus.in';
    default:
      return dev ? 'https://niox-tickets.test' : 'https://takebus.in';
  }
};

export const buildEcosystemUrl = (targetApp, path = '/') => {
  const base = getEcosystemBaseUrl(targetApp);
  const cleanPath = path ? (path.startsWith('/') ? path : `/${path}`) : '';
  return `${base}${cleanPath}`;
};

export const openEcosystemApp = async (targetApp, options = {}) => {
  const { path = '', user = null, sameTab = false } = options;
  const destBaseUrl = buildEcosystemUrl(targetApp, path);
  const phone = user?.phone || user?.mobile || '';

  if (!phone) {
    if (sameTab) {
      window.location.replace(destBaseUrl);
    } else {
      window.open(destBaseUrl, '_blank', 'noopener,noreferrer');
    }
    return;
  }

  let newTab = null;
  if (!sameTab) {
    newTab = window.open('', '_blank');
    if (newTab) {
      try {
        newTab.document.write(`
          <!DOCTYPE html>
          <html style="background:#090a0f;color:#fff;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
            <div style="text-align:center;">
              <div style="width:36px;height:36px;border:3px solid rgba(255,255,255,0.15);border-top-color:#3b82f6;border-radius:50%;animation:spin 0.8s linear infinite;margin:0 auto 14px;"></div>
              <p style="font-size:13px;font-weight:600;letter-spacing:0.5px;color:#94a3b8;">Single Sign-On Authentication...</p>
            </div>
            <style>@keyframes spin{to{transform:rotate(360deg)}}</style>
          </html>
        `);
      } catch {}
    }
  }

  let targetUrl = destBaseUrl;
  try {
    const res = await axios.post(`${getMasterApiBase()}/auth/sso/token`, {
      mobile: phone,
      target_app: targetApp,
      name: user?.name,
      email: user?.email
    }, { timeout: 5000 });

    if (res.data?.success && res.data?.token) {
      const sep = destBaseUrl.includes('?') ? '&' : '?';
      targetUrl = `${destBaseUrl}${sep}sso_token=${encodeURIComponent(res.data.token)}`;
    }
  } catch (err) {
    console.warn('SSO token acquisition failed, falling back to direct URL:', err);
  }

  if (sameTab) {
    window.location.replace(targetUrl);
  } else if (newTab) {
    newTab.location.href = targetUrl;
  } else {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  }
};
