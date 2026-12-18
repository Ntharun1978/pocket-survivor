package com.wickwarden.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.util.Locale;

/**
 * Thin native shell. The whole game is the self-contained page bundled at
 * assets/www/index.html; this activity only hosts it full screen, forwards
 * lifecycle / Back / display-cutout information, and offers light haptics.
 * Nothing is loaded from the network and the app holds no permissions.
 */
public class MainActivity extends Activity {
    private static final String GAME_URL = "file:///android_asset/www/index.html";

    private WebView web;
    private boolean pageReady = false;
    private OnBackInvokedCallback backCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
        }

        web = new WebView(this);
        web.setBackgroundColor(0xFF0A0D1C);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(true);
        web.setLongClickable(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                return true; // no text-selection / context menu over the game
            }
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100); // ignore system font scale: the game lays out its own text
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);

        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // The game never navigates; refuse anything that is not the bundled page.
                return !GAME_URL.equals(request.getUrl().toString());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                pushInsets();
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // The WebView renderer was killed (usually memory pressure in the
                // background). Rebuild the activity instead of crashing the app.
                pageReady = false;
                recreate();
                return true;
            }
        });

        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                pushInsets();
                return insets;
            }
        });

        setContentView(web);
        hideSystemBars();

        if (Build.VERSION.SDK_INT >= 33) {
            backCallback = new OnBackInvokedCallback() {
                @Override
                public void onBackInvoked() {
                    handleBack();
                }
            };
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        }

        web.loadUrl(GAME_URL);
    }

    /** Sends display-cutout / system-bar insets to the page in CSS pixels. */
    private void pushInsets() {
        if (web == null || !pageReady) return;
        int top = 0, right = 0, bottom = 0, left = 0;
        WindowInsets wi = web.getRootWindowInsets();
        if (wi != null) {
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout c = wi.getDisplayCutout();
                if (c != null) {
                    top = c.getSafeInsetTop();
                    right = c.getSafeInsetRight();
                    bottom = c.getSafeInsetBottom();
                    left = c.getSafeInsetLeft();
                }
            }
            if (Build.VERSION.SDK_INT >= 30) {
                // Bars are hidden (immersive); only keep whatever is still really visible.
                Insets bars = wi.getInsets(WindowInsets.Type.systemBars());
                top = Math.max(top, bars.top);
                right = Math.max(right, bars.right);
                bottom = Math.max(bottom, bars.bottom);
                left = Math.max(left, bars.left);
            }
        }
        float d = getResources().getDisplayMetrics().density;
        if (d <= 0f) d = 1f;
        String js = String.format(Locale.US,
                "window.__wwInsets&&window.__wwInsets(%.1f,%.1f,%.1f,%.1f)",
                top / d, right / d, bottom / d, left / d);
        web.evaluateJavascript(js, null);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            w.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        } else if (web != null && pageReady) {
            // Notification shade, system dialog, recent-apps: pause the run.
            web.evaluateJavascript("window.__wwPause&&window.__wwPause()", null);
        }
    }

    @Override
    protected void onPause() {
        if (web != null) {
            if (pageReady) web.evaluateJavascript("window.__wwPause&&window.__wwPause()", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
            if (pageReady) web.evaluateJavascript("window.__wwResume&&window.__wwResume()", null);
        }
        hideSystemBars();
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
        }
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** Android Back: the page decides (close a menu, pause the run); otherwise leave the app. */
    private void handleBack() {
        if (web == null || !pageReady) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript(
                "(function(){try{return !!(window.__wwBack&&window.__wwBack())}catch(e){return false}})()",
                new android.webkit.ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (!"true".equals(value)) moveTaskToBack(true);
                    }
                });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // Android 12 and older (newer versions use the OnBackInvokedCallback above).
        handleBack();
    }

    /** Minimal bridge exposed to the bundled page only. */
    private final class Bridge {
        @JavascriptInterface
        public void haptic(final int kind) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (web == null) return;
                    int c = HapticFeedbackConstants.VIRTUAL_KEY;
                    if (kind == 1) c = HapticFeedbackConstants.KEYBOARD_TAP;
                    else if (kind == 2) c = HapticFeedbackConstants.LONG_PRESS;
                    web.performHapticFeedback(c);
                }
            });
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    moveTaskToBack(true);
                }
            });
        }

        @JavascriptInterface
        public String shellVersion() {
            return "1";
        }
    }
}
