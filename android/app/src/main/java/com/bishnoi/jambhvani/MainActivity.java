package com.bishnoi.jambhvani;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView wv = getBridge().getWebView();
            wv.setFocusable(true);
            wv.setFocusableInTouchMode(true);
            wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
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
