package com.nioxon.nioxplay;

import android.Manifest;
import android.app.UiModeManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.wifi.WifiNetworkSpecifier;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "NioxEdgeNet";
    private static final String PREFS_NAME = "niox_edge_prefs";
    private static final String KEY_EDGE_IP = "edge_ip";
    private static final String KEY_TRAVEL_MODE = "travel_mode_lock";
    private static final String DEFAULT_EDGE_IP = "192.168.1.2";
    private static final int REQ_CAMERA_PERMISSION = 9041;

    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback wifiCallback;
    private ConnectivityManager.NetworkCallback specifierCallback;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile Network latestWifiNetwork = null;
    private volatile Network boundEdgeNetwork = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
            webView.addJavascriptInterface(new EdgeNetworkBridge(), "NioxEdgeNetwork");
        }
        registerWifiEdgeMonitor();
        scanActiveWifiAndBind(false);
    }

    @Override
    public void onResume() {
        super.onResume();
        scanActiveWifiAndBind(false);
    }

    private void scanActiveWifiAndBind(final boolean notifyUi) {
        if (connectivityManager == null) return;
        try {
            Network[] networks = connectivityManager.getAllNetworks();
            Network fallbackWifi = null;
            for (Network net : networks) {
                NetworkCapabilities caps = connectivityManager.getNetworkCapabilities(net);
                if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                    latestWifiNetwork = net;
                    fallbackWifi = net;
                    probeAndBindIfBusEdge(net, notifyUi, 1);
                    return;
                }
            }
            if (fallbackWifi == null && notifyUi) {
                JSONObject payload = new JSONObject();
                payload.put("connected", false);
                payload.put("edgeIp", getSavedEdgeIp());
                payload.put("message", "No active Wi-Fi interface found. Connect to Bus EAP Wi-Fi or scan QR.");
                emitJsEvent("niox-wifi-connect-result", payload);
            }
        } catch (Exception e) {
            Log.w(TAG, "Unable to scan active Wi-Fi networks: " + e.getMessage());
        }
    }

    private boolean isTravelModeSaved() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(KEY_TRAVEL_MODE, false);
    }

    private void saveTravelMode(boolean enabled) {
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_TRAVEL_MODE, enabled)
                .apply();
    }

    private String sanitizeIp(String raw) {
        if (raw == null) return DEFAULT_EDGE_IP;
        String clean = raw.trim().replaceAll("^https?://", "").replaceAll("/.*$", "");
        if (clean.matches("^(\\d{1,3}\\.){3}\\d{1,3}$")) {
            return clean;
        }
        return DEFAULT_EDGE_IP;
    }

    private String getSavedEdgeIp() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return sanitizeIp(prefs.getString(KEY_EDGE_IP, DEFAULT_EDGE_IP));
    }

    private void emitJsEvent(final String eventName, final JSONObject detail) {
        final WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView == null) return;
        final String js = "window.dispatchEvent(new CustomEvent("
                + JSONObject.quote(eventName)
                + ", { detail: " + detail.toString() + " }));";
        runOnUiThread(() -> webView.evaluateJavascript(js, null));
    }

    private void registerWifiEdgeMonitor() {
        if (connectivityManager == null) return;

        // Request TRANSPORT_WIFI without requiring NET_CAPABILITY_INTERNET so offline EAP225 Wi-Fi is detected
        NetworkRequest request = new NetworkRequest.Builder()
                .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                .build();

        wifiCallback = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network network) {
                latestWifiNetwork = network;
                probeAndBindIfBusEdge(network, false, 1);
            }

            @Override
            public void onLost(Network network) {
                if (network.equals(latestWifiNetwork)) {
                    latestWifiNetwork = null;
                }
                if (network.equals(boundEdgeNetwork)) {
                    unbindEdgeNetwork();
                    try {
                        JSONObject lostPayload = new JSONObject();
                        lostPayload.put("connected", false);
                        lostPayload.put("edgeIp", getSavedEdgeIp());
                        emitJsEvent("niox-edge-bound", lostPayload);
                    } catch (Exception ignored) {
                    }
                }
            }
        };

        try {
            connectivityManager.registerNetworkCallback(request, wifiCallback);
        } catch (Exception e) {
            Log.w(TAG, "Unable to register Wi-Fi monitor: " + e.getMessage());
        }
    }

    private void probeAndBindIfBusEdge(final Network wifiNetwork, final boolean notifyUi, final int maxAttempts) {
        if (wifiNetwork == null || connectivityManager == null) return;
        executor.execute(() -> {
            String edgeIp = getSavedEdgeIp();
            int attempts = Math.max(1, maxAttempts);
            for (int i = 0; i < attempts; i++) {
                HttpURLConnection conn = null;
                try {
                    URL pingUrl = new URL("http://" + edgeIp + "/api/v1/ping");
                    conn = (HttpURLConnection) wifiNetwork.openConnection(pingUrl);
                    conn.setRequestMethod("GET");
                    conn.setConnectTimeout(1500);
                    conn.setReadTimeout(1500);
                    int code = conn.getResponseCode();
                    if (code >= 200 && code < 300) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            connectivityManager.bindProcessToNetwork(wifiNetwork);
                            boundEdgeNetwork = wifiNetwork;
                            Log.i(TAG, "Bound NioxPlay process to offline bus Wi-Fi (" + edgeIp + ")");
                        }
                        try {
                            JSONObject boundPayload = new JSONObject();
                            boundPayload.put("connected", true);
                            boundPayload.put("edgeIp", edgeIp);
                            emitJsEvent("niox-edge-bound", boundPayload);
                        } catch (Exception ignored) {
                        }
                        if (notifyUi) {
                            JSONObject payload = new JSONObject();
                            payload.put("connected", true);
                            payload.put("edgeIp", edgeIp);
                            payload.put("message", "Connected to Bus Server (" + edgeIp + "). Other apps stay on Mobile Data.");
                            emitJsEvent("niox-wifi-connect-result", payload);
                        }
                        return;
                    }
                } catch (Exception e) {
                    Log.d(TAG, "Wi-Fi probe attempt " + (i + 1) + " failed (" + e.getMessage() + ")");
                } finally {
                    if (conn != null) conn.disconnect();
                }
                if (i + 1 < attempts) {
                    try {
                        Thread.sleep(450);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }
            }

            if (wifiNetwork.equals(boundEdgeNetwork)) {
                unbindEdgeNetwork();
            }
            if (notifyUi) {
                try {
                    JSONObject payload = new JSONObject();
                    payload.put("connected", false);
                    payload.put("edgeIp", edgeIp);
                    payload.put("message", "Joined Wi-Fi, but Bus Server " + edgeIp + " did not respond yet.");
                    emitJsEvent("niox-wifi-connect-result", payload);
                } catch (Exception ignored) {
                }
            }
        });
    }

    private void unbindEdgeNetwork() {
        if (connectivityManager != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            connectivityManager.bindProcessToNetwork(null);
            boundEdgeNetwork = null;
            Log.i(TAG, "Unbound NioxPlay process back to OS default network");
        }
    }

    private void releaseSpecifierCallback() {
        if (connectivityManager != null && specifierCallback != null) {
            try {
                connectivityManager.unregisterNetworkCallback(specifierCallback);
            } catch (Exception ignored) {
            }
            specifierCallback = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_CAMERA_PERMISSION) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            try {
                JSONObject payload = new JSONObject();
                payload.put("granted", granted);
                emitJsEvent("niox-camera-permission-result", payload);
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    public void onDestroy() {
        if (connectivityManager != null && wifiCallback != null) {
            try {
                connectivityManager.unregisterNetworkCallback(wifiCallback);
            } catch (Exception ignored) {
            }
        }
        releaseSpecifierCallback();
        unbindEdgeNetwork();
        executor.shutdownNow();
        super.onDestroy();
    }

    public class EdgeNetworkBridge {
        @JavascriptInterface
        public String getEdgeIp() {
            return getSavedEdgeIp();
        }

        @JavascriptInterface
        public void setEdgeIp(String ip) {
            String clean = sanitizeIp(ip);
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_EDGE_IP, clean)
                    .apply();
            if (latestWifiNetwork != null) {
                probeAndBindIfBusEdge(latestWifiNetwork, false, 1);
            }
        }

        @JavascriptInterface
        public void setTravelMode(boolean enabled) {
            saveTravelMode(enabled);
            if (!enabled) {
                releaseSpecifierCallback();
                unbindEdgeNetwork();
                try {
                    JSONObject lostPayload = new JSONObject();
                    lostPayload.put("connected", false);
                    lostPayload.put("edgeIp", getSavedEdgeIp());
                    emitJsEvent("niox-edge-bound", lostPayload);
                } catch (Exception ignored) {
                }
            } else if (latestWifiNetwork != null) {
                probeAndBindIfBusEdge(latestWifiNetwork, false, 1);
            }
        }

        @JavascriptInterface
        public boolean isTravelMode() {
            return isTravelModeSaved();
        }

        @JavascriptInterface
        public void disconnectBusWifi() {
            setTravelMode(false);
        }

        @JavascriptInterface
        public void rebindWifi() {
            if (latestWifiNetwork != null) {
                probeAndBindIfBusEdge(latestWifiNetwork, true, 1);
            } else {
                scanActiveWifiAndBind(true);
            }
        }

        @JavascriptInterface
        public boolean isBoundToEdgeWifi() {
            return boundEdgeNetwork != null;
        }

        @JavascriptInterface
        public boolean isAndroidTv() {
            UiModeManager uiModeManager = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
            return uiModeManager != null
                    && uiModeManager.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
        }

        @JavascriptInterface
        public boolean hasCameraHardware() {
            return getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY);
        }

        @JavascriptInterface
        public boolean hasCameraPermission() {
            return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                    == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestCameraPermission() {
            if (!hasCameraPermission()) {
                ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[]{Manifest.permission.CAMERA},
                        REQ_CAMERA_PERMISSION
                );
            } else {
                try {
                    JSONObject payload = new JSONObject();
                    payload.put("granted", true);
                    emitJsEvent("niox-camera-permission-result", payload);
                } catch (Exception ignored) {
                }
            }
        }

        @JavascriptInterface
        public void openWifiSettings() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Settings.ACTION_WIFI_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            });
        }

        @JavascriptInterface
        public void connectToBusWifi(String ssid, String password, String edgeIp) {
            if (edgeIp != null && !edgeIp.trim().isEmpty()) {
                String cleanIp = sanitizeIp(edgeIp);
                getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                        .edit()
                        .putString(KEY_EDGE_IP, cleanIp)
                        .apply();
            }
            saveTravelMode(true);

            final String cleanSsid = ssid != null ? ssid.trim() : "";
            final String cleanPass = password != null ? password : "";

            if (cleanSsid.isEmpty()) {
                rebindWifi();
                return;
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && connectivityManager != null) {
                releaseSpecifierCallback();
                WifiNetworkSpecifier.Builder builder = new WifiNetworkSpecifier.Builder()
                        .setSsid(cleanSsid);
                if (!cleanPass.isEmpty()) {
                    builder.setWpa2Passphrase(cleanPass);
                }

                // Request local Wi-Fi WITHOUT NET_CAPABILITY_INTERNET so Android keeps all other apps on 4G/5G Mobile Data
                NetworkRequest request = new NetworkRequest.Builder()
                        .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                        .setNetworkSpecifier(builder.build())
                        .build();

                specifierCallback = new ConnectivityManager.NetworkCallback() {
                    @Override
                    public void onAvailable(Network network) {
                        latestWifiNetwork = network;
                        // Bind NioxPlay process immediately so requests route strictly over this Bus Wi-Fi
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            connectivityManager.bindProcessToNetwork(network);
                            boundEdgeNetwork = network;
                        }
                        probeAndBindIfBusEdge(network, true, 4);
                    }

                    @Override
                    public void onUnavailable() {
                        try {
                            JSONObject payload = new JSONObject();
                            payload.put("connected", false);
                            payload.put("ssid", cleanSsid);
                            payload.put("message", "Wi-Fi permission cancelled or SSID '" + cleanSsid + "' was not found in range.");
                            emitJsEvent("niox-wifi-connect-result", payload);
                        } catch (Exception ignored) {
                        }
                    }

                    @Override
                    public void onLost(Network network) {
                        if (network.equals(boundEdgeNetwork)) {
                            unbindEdgeNetwork();
                            try {
                                JSONObject lostPayload = new JSONObject();
                                lostPayload.put("connected", false);
                                lostPayload.put("edgeIp", getSavedEdgeIp());
                                emitJsEvent("niox-edge-bound", lostPayload);
                            } catch (Exception ignored) {
                            }
                        }
                    }
                };

                try {
                    connectivityManager.requestNetwork(request, specifierCallback, 30000);
                } catch (Exception e) {
                    try {
                        JSONObject payload = new JSONObject();
                        payload.put("connected", false);
                        payload.put("message", "Could not initiate Wi-Fi switch: " + e.getMessage());
                        emitJsEvent("niox-wifi-connect-result", payload);
                    } catch (Exception ignored) {
                    }
                }
            } else {
                openWifiSettings();
            }
        }
    }
}
