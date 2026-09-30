import { postNioxData, getNioxData, getNetworkContext } from '@/store/api';

export default {
  syncDevice(deviceId, model) {
    return postNioxData('/device/sync', { device_id: deviceId, model });
  },
  syncLogs(deviceId, logs) {
    return postNioxData('/device/sync-logs', { device_id: deviceId, logs });
  },
  logImpression(adId, deviceId) {
    const netContext = getNetworkContext();
    return postNioxData('/device/impression', { 
      ad_id: adId, 
      device_id: deviceId,
      delivery_channel: netContext.delivery_channel,
      network_type: netContext.network_type,
      is_local_bus: netContext.is_local_bus,
      bus_id: netContext.bus_id,
      seat_number: netContext.seat_number,
    });
  },
  logClick(adId, deviceId) {
    const netContext = getNetworkContext();
    return postNioxData('/device/click', { 
      ad_id: adId, 
      device_id: deviceId,
      delivery_channel: netContext.delivery_channel,
      network_type: netContext.network_type,
      is_local_bus: netContext.is_local_bus,
      bus_id: netContext.bus_id,
      seat_number: netContext.seat_number,
    });
  },
  playAd(adId) {
    return getNioxData(`/device/play-ad/${adId}`);
  },
  heartbeat(deviceId, status = 'active') {
    return postNioxData('/device/heartbeat', { device_id: deviceId, status });
  }
};