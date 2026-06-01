import { postNioxData, getNioxData } from '@/store/api';

export default {
  syncDevice(deviceId, model) {
    return postNioxData('/device/sync', { device_id: deviceId, model });
  },
  syncLogs(deviceId, logs) {
    return postNioxData('/device/sync-logs', { device_id: deviceId, logs });
  },
  logImpression(adId, deviceId) {
    return postNioxData('/device/impression', { ad_id: adId, device_id: deviceId });
  },
  logClick(adId, deviceId) {
    return postNioxData('/device/click', { ad_id: adId, device_id: deviceId });
  },
  playAd(adId) {
    return getNioxData(`/device/play-ad/${adId}`);
  },
  heartbeat(deviceId, status = 'active') {
    return postNioxData('/device/heartbeat', { device_id: deviceId, status });
  }
};