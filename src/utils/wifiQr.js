const IPV4_RE = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

function unescapeWifiField(value) {
  return String(value || '').replace(/\\([\\;,:])/g, '$1');
}

function splitEscapedTokens(raw) {
  const tokens = [];
  let cur = '';
  let escaped = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (escaped) {
      cur += '\\' + ch;
      escaped = false;
    } else if (ch === '\\') {
      escaped = true;
    } else if (ch === ';') {
      tokens.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur) tokens.push(cur);
  return tokens;
}

export function isValidIpv4(ip) {
  return IPV4_RE.test(String(ip || '').trim());
}

/**
 * Parses standard Wi-Fi QR payloads (`WIFI:T:WPA;S:NioxPlay-Bus;P:secret;;`),
 * NioxPlay JSON payloads (`{"ssid":"...","password":"...","ip":"192.168.1.2"}`),
 * or `nioxplay://wifi?ssid=...&password=...&ip=...` links.
 */
export function parseWifiQrPayload(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  // 1. Standard Wi-Fi QR format (Android / iOS / TP-Link EAP Share QR)
  if (/^WIFI:/i.test(text)) {
    const body = text.slice(5);
    const fields = {};
    for (const token of splitEscapedTokens(body)) {
      const colonIdx = token.indexOf(':');
      if (colonIdx === -1) continue;
      const key = token.slice(0, colonIdx).trim().toUpperCase();
      const val = unescapeWifiField(token.slice(colonIdx + 1));
      if (key) fields[key] = val;
    }
    if (!fields.S) return null;
    return {
      ssid: fields.S,
      password: fields.P || '',
      security: fields.T || (fields.P ? 'WPA' : 'nopass'),
      hidden: fields.H === 'true',
      edgeIp: isValidIpv4(fields.IP) ? fields.IP : '',
      busNumber: fields.B || '',
    };
  }

  // 2. NioxPlay JSON QR payload
  if (text.startsWith('{') && text.endsWith('}')) {
    try {
      const obj = JSON.parse(text);
      const ssid = String(obj.ssid || obj.S || '').trim();
      if (!ssid) return null;
      const rawIp = String(obj.ip || obj.edge_ip || obj.server_ip || '').trim();
      return {
        ssid,
        password: String(obj.password || obj.P || ''),
        security: String(obj.security || obj.T || (obj.password ? 'WPA' : 'nopass')),
        hidden: Boolean(obj.hidden),
        edgeIp: isValidIpv4(rawIp) ? rawIp : '',
        busNumber: String(obj.bus_number || obj.busNumber || ''),
      };
    } catch {
      return null;
    }
  }

  // 3. NioxPlay URI payload (`nioxplay://wifi?ssid=...&password=...&ip=192.168.1.2`)
  if (/^(nioxplay|https?):\/\//i.test(text)) {
    try {
      const u = new URL(text);
      const ssid = (u.searchParams.get('ssid') || '').trim();
      if (ssid) {
        const rawIp = (u.searchParams.get('ip') || u.searchParams.get('edge_ip') || '').trim();
        return {
          ssid,
          password: u.searchParams.get('password') || '',
          security: u.searchParams.get('security') || (u.searchParams.get('password') ? 'WPA' : 'nopass'),
          hidden: u.searchParams.get('hidden') === 'true',
          edgeIp: isValidIpv4(rawIp) ? rawIp : '',
          busNumber: u.searchParams.get('bus_number') || '',
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}
