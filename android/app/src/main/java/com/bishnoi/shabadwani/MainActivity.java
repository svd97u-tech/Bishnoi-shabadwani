package com.bishnoi.shabadwani;

import android.app.DownloadManager;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Parcelable;
import android.provider.MediaStore;
import android.view.Display;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class MainActivity extends BridgeActivity {

    private volatile boolean apkDownloadActive = false;
    private static final Set<String> EXCLUDED_UPI_PACKAGES = new HashSet<>(
        Arrays.asList("com.whatsapp", "com.whatsapp.w4b")
    );

    private void emitApkProgress(final int pct, final boolean done, final String errorMsg) {
        final WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView == null) return;
        final String safeErr = errorMsg == null ? "" : errorMsg.replace("\\", "").replace("\"", "'");
        final String js = "window.dispatchEvent(new CustomEvent('shabadwani-apk-progress',{detail:{pct:"
            + pct
            + ",done:"
            + done
            + ",error:\""
            + safeErr
            + "\"}}));";
        runOnUiThread(() -> webView.evaluateJavascript(js, null));
    }

    private void copyToPublicDownloads(File sourceFile, String fileName) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                values.put(MediaStore.Downloads.MIME_TYPE, "application/vnd.android.package-archive");
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    try (InputStream in = new FileInputStream(sourceFile);
                         OutputStream out = getContentResolver().openOutputStream(uri)) {
                        if (out != null) {
                            byte[] buf = new byte[16384];
                            int n;
                            while ((n = in.read(buf)) > 0) {
                                out.write(buf, 0, n);
                            }
                        }
                    }
                }
            } else {
                File pubDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (pubDir != null) {
                    if (!pubDir.exists()) pubDir.mkdirs();
                    File dest = new File(pubDir, fileName);
                    try (InputStream in = new FileInputStream(sourceFile);
                         OutputStream out = new FileOutputStream(dest)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            out.write(buf, 0, n);
                        }
                    }
                }
            }
        } catch (Exception ignored) {
            // Private external cache copy stays optional
        }
    }

    private void openDownloadsFolder(String fileName) {
        Toast.makeText(
            MainActivity.this,
            fileName + " Download फ़ोल्डर में सहेजा गया — फ़ाइल खोलकर इंस्टॉल करें",
            Toast.LENGTH_LONG
        ).show();
        try {
            Intent intent = new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {
            // Toast informs user where file is stored
        }
    }

    private boolean enqueueNativeDownload(String url, String fileName, String title) {
        if (url == null || !url.startsWith("https://")) {
            return false;
        }
        if (apkDownloadActive) {
            return true;
        }
        String safeName = (fileName != null && !fileName.trim().isEmpty())
            ? fileName.replaceAll("[^a-zA-Z0-9._-]", "_")
            : "Bishnoi-Shabadwani.apk";
        if (!safeName.endsWith(".apk")) {
            safeName = safeName + ".apk";
        }
        final String targetName = safeName;
        apkDownloadActive = true;
        emitApkProgress(1, false, "");

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = url;
                for (int hops = 0; hops < 6; hops++) {
                    HttpURLConnection next = (HttpURLConnection) new URL(currentUrl).openConnection();
                    next.setInstanceFollowRedirects(false);
                    next.setConnectTimeout(15000);
                    next.setReadTimeout(30000);
                    next.setRequestProperty("User-Agent", "bishnoi-shabadwani-app");
                    int code = next.getResponseCode();
                    if (code >= 300 && code < 400) {
                        String loc = next.getHeaderField("Location");
                        next.disconnect();
                        if (loc == null || loc.isEmpty()) break;
                        currentUrl = new URL(new URL(currentUrl), loc).toString();
                        continue;
                    }
                    conn = next;
                    break;
                }

                if (conn == null || conn.getResponseCode() < 200 || conn.getResponseCode() >= 300) {
                    emitApkProgress(-1, false, "डाउनलोड सर्वर से संपर्क नहीं हो सका।");
                    return;
                }

                long totalBytes = conn.getContentLengthLong();
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) dir = getCacheDir();
                if (!dir.exists()) dir.mkdirs();
                File outFile = new File(dir, targetName);

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(outFile)) {
                    byte[] buffer = new byte[16384];
                    long received = 0;
                    int lastPct = 1;
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        received += read;
                        if (totalBytes > 0) {
                            int pct = (int) Math.min(99, (received * 100L) / totalBytes);
                            if (pct > lastPct) {
                                lastPct = pct;
                                emitApkProgress(pct, false, "");
                            }
                        }
                    }
                }

                copyToPublicDownloads(outFile, targetName);
                if (outFile.exists()) {
                    outFile.delete();
                }
                emitApkProgress(100, true, "");
                runOnUiThread(() -> openDownloadsFolder(targetName));
            } catch (Exception err) {
                emitApkProgress(-1, false, "डाउनलोड विफल रहा — इंटरनेट जांचकर पुनः प्रयास करें।");
            } finally {
                if (conn != null) conn.disconnect();
                apkDownloadActive = false;
            }
        }).start();

        return true;
    }

    private boolean openFilteredUpiChooser(Uri uri) {
        PackageManager pm = getPackageManager();
        Intent baseIntent = new Intent(Intent.ACTION_VIEW, uri);
        List<ResolveInfo> resolved = pm.queryIntentActivities(baseIntent, PackageManager.MATCH_DEFAULT_ONLY);
        if (resolved == null || resolved.isEmpty()) {
            resolved = pm.queryIntentActivities(baseIntent, 0);
        }

        List<Intent> targetedIntents = new ArrayList<>();
        List<ComponentName> excludedComponents = new ArrayList<>();
        Set<String> seenPackages = new HashSet<>();

        for (ResolveInfo info : resolved) {
            if (info.activityInfo == null) continue;
            String pkg = info.activityInfo.packageName;
            if (EXCLUDED_UPI_PACKAGES.contains(pkg)) {
                excludedComponents.add(new ComponentName(pkg, info.activityInfo.name));
                continue;
            }
            if (seenPackages.contains(pkg)) continue;
            seenPackages.add(pkg);
            Intent appIntent = new Intent(Intent.ACTION_VIEW, uri);
            appIntent.setPackage(pkg);
            appIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            targetedIntents.add(appIntent);
        }

        if (targetedIntents.isEmpty()) {
            runOnUiThread(() -> Toast.makeText(
                MainActivity.this,
                "फोन में PhonePe, GPay, Paytm या BHIM जैसा पेमेंट UPI ऐप नहीं मिला",
                Toast.LENGTH_LONG
            ).show());
            return true;
        }

        if (targetedIntents.size() == 1) {
            startActivity(targetedIntents.get(0));
            return true;
        }

        Intent primary = targetedIntents.remove(0);
        Intent chooser = Intent.createChooser(primary, "UPI पेमेंट ऐप चुनें");
        chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, targetedIntents.toArray(new Parcelable[0]));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && !excludedComponents.isEmpty()) {
            chooser.putExtra(
                Intent.EXTRA_EXCLUDE_COMPONENTS,
                excludedComponents.toArray(new ComponentName[0])
            );
        }
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(chooser);
        return true;
    }

    private class ShabadwaniNativeBridge {
        @JavascriptInterface
        public boolean downloadApk(String url, String fileName, String title) {
            return enqueueNativeDownload(url, fileName, title);
        }

        @JavascriptInterface
        public boolean shareContent(String title, String text, String url) {
            try {
                StringBuilder body = new StringBuilder();
                if (text != null && !text.trim().isEmpty()) {
                    body.append(text.trim());
                }
                if (url != null && !url.trim().isEmpty()) {
                    if (body.length() > 0) body.append("\n");
                    body.append(url.trim());
                }
                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                sendIntent.setType("text/plain");
                if (title != null && !title.trim().isEmpty()) {
                    sendIntent.putExtra(Intent.EXTRA_SUBJECT, title.trim());
                }
                sendIntent.putExtra(Intent.EXTRA_TEXT, body.toString());
                Intent chooser = Intent.createChooser(sendIntent, "बिश्नोई शब्दवाणी शेयर करें");
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(chooser);
                return true;
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean openUpiApp(String upiUrl, String targetPackage) {
            if (upiUrl == null || !upiUrl.trim().startsWith("upi:")) {
                return false;
            }
            Uri uri = Uri.parse(upiUrl.trim());
            if (targetPackage != null && !targetPackage.trim().isEmpty()) {
                try {
                    Intent targeted = new Intent(Intent.ACTION_VIEW, uri);
                    targeted.setPackage(targetPackage.trim());
                    targeted.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(targeted);
                    return true;
                } catch (Exception ignored) {
                    runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "चयनित UPI ऐप उपलब्ध नहीं है — उपलब्ध UPI ऐप सूची खुल रही है",
                        Toast.LENGTH_SHORT
                    ).show());
                }
            }
            try {
                return openFilteredUpiChooser(uri);
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean openExternalUri(String url) {
            if (url == null || url.trim().isEmpty()) {
                return false;
            }
            String clean = url.trim();
            if (clean.startsWith("upi:")) {
                return openUpiApp(clean, "");
            }
            if (!(clean.startsWith("mailto:") || clean.startsWith("tel:"))) {
                return false;
            }
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(clean));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                Intent chooser = Intent.createChooser(intent, "ऐप चुनें");
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(chooser);
                return true;
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public void setKeepScreenOn(boolean enable) {
            runOnUiThread(() -> {
                if (enable) {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public String getAppVersion() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                String name = info.versionName != null ? info.versionName : "1.0";
                long code = Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
                return "{\"versionName\":\"" + name.replace("\"", "") + "\",\"versionCode\":" + code + "}";
            } catch (Exception ignored) {
                return "{\"versionName\":\"1.0\",\"versionCode\":10}";
            }
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }

        // Request highest supported display refresh rate (90Hz/120Hz+) for ultra-smooth scrolling & animations
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                Display display = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? getDisplay()
                    : getWindowManager().getDefaultDisplay();
                if (display != null) {
                    Display.Mode currentMode = display.getMode();
                    Display.Mode bestMode = currentMode;
                    for (Display.Mode m : display.getSupportedModes()) {
                        boolean sameRes = m.getPhysicalWidth() == currentMode.getPhysicalWidth()
                            && m.getPhysicalHeight() == currentMode.getPhysicalHeight();
                        if (sameRes && m.getRefreshRate() > bestMode.getRefreshRate()) {
                            bestMode = m;
                        }
                    }
                    if (bestMode != null) {
                        WindowManager.LayoutParams attrs = getWindow().getAttributes();
                        attrs.preferredDisplayModeId = bestMode.getModeId();
                        getWindow().setAttributes(attrs);
                    }
                }
            } catch (Exception ignored) {
                // Ignore on devices that lock display mode switching
            }
        }

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView wv = getBridge().getWebView();
            wv.setFocusable(true);
            wv.setFocusableInTouchMode(true);
            wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
            wv.addJavascriptInterface(new ShabadwaniNativeBridge(), "ShabadwaniNative");
            wv.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
                String name = "Bishnoi-Shabadwani.apk";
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
                        "(function(){ return typeof window.__shabadwaniHandleBack === 'function' ? window.__shabadwaniHandleBack() : 'fallback'; })()",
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
                            } else if (!atHome && currentUrl != null && currentUrl.startsWith("http")) {
                                try {
                                    Uri u = Uri.parse(currentUrl);
                                    webView.loadUrl(u.getScheme() + "://" + u.getAuthority() + "/");
                                } catch (Exception ignored) {
                                    finish();
                                }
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
