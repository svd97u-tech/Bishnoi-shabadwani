package com.bishnoi.jambhvani;

import android.app.DownloadManager;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private boolean enqueueNativeDownload(String url, String fileName, String title) {
        if (url == null || !url.startsWith("https://")) {
            return false;
        }
        try {
            String safeName = (fileName != null && !fileName.trim().isEmpty())
                ? fileName.replaceAll("[^a-zA-Z0-9._-]", "_")
                : "bishnoi-shabadwani.apk";
            if (!safeName.endsWith(".apk")) {
                safeName = safeName + ".apk";
            }
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
            req.setTitle(title != null && !title.isEmpty() ? title : "बिश्नोई शब्दवाणी APK");
            req.setDescription("नवीनतम Android ऐप डाउनलोड हो रहा है");
            req.setMimeType("application/vnd.android.package-archive");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeName);

            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm == null) {
                return false;
            }
            dm.enqueue(req);
            final String label = safeName;
            runOnUiThread(() -> Toast.makeText(
                MainActivity.this,
                "डाउनलोड प्रारंभ (" + label + ") — पूरा होने पर नोटिफिकेशन से इंस्टॉल करें",
                Toast.LENGTH_LONG
            ).show());
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private class JambhNativeBridge {
        @JavascriptInterface
        public boolean downloadApk(String url, String fileName, String title) {
            return enqueueNativeDownload(url, fileName, title);
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public String getAppVersion() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                String name = info.versionName != null ? info.versionName : "1.9";
                long code = Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
                return "{\"versionName\":\"" + name.replace("\"", "") + "\",\"versionCode\":" + code + "}";
            } catch (Exception ignored) {
                return "{\"versionName\":\"1.9\",\"versionCode\":10}";
            }
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView wv = getBridge().getWebView();
            wv.setFocusable(true);
            wv.setFocusableInTouchMode(true);
            wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
            wv.addJavascriptInterface(new JambhNativeBridge(), "JambhNative");
            wv.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
                String name = "bishnoi-shabadwani.apk";
                if (url != null && url.contains("/")) {
                    String tail = Uri.parse(url).getLastPathSegment();
                    if (tail != null && tail.endsWith(".apk")) {
                        name = tail;
                    }
                }
                enqueueNativeDownload(url, name, "बिश्नोई शब्दवाणी APK");
            });
        }

        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                    if (webView == null) {
                        finish();
                        return;
                    }

                    webView.evaluateJavascript(
                        "(function(){ return typeof window.__jambhHandleBack === 'function' ? window.__jambhHandleBack() : 'fallback'; })()",
                        result -> {
                            if ("\"handled\"".equals(result)) {
                                return;
                            }
                            if ("\"exit\"".equals(result)) {
                                finish();
                                return;
                            }

                            String currentUrl = webView.getUrl();
                            boolean atHome = false;
                            if (currentUrl != null) {
                                try {
                                    String path = Uri.parse(currentUrl).getPath();
                                    atHome = path == null || path.isEmpty() || "/".equals(path);
                                } catch (Exception ignored) {}
                            }

                            if (!atHome && webView.canGoBack()) {
                                webView.goBack();
                            } else if (!atHome && currentUrl != null && currentUrl.startsWith("https://")) {
                                webView.loadUrl("https://jambh-vani.vercel.app/");
                            } else {
                                finish();
                            }
                        }
                    );
                }
            }
        );
    }
}
