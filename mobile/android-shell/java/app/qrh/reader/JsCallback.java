package app.qrh.reader;

import android.webkit.WebView;

/** Runs one JavaScript callback on the WebView UI thread. */
public class JsCallback implements Runnable {
    private final WebView webView;
    private final String script;

    public JsCallback(WebView webView, String script) {
        this.webView = webView;
        this.script = script;
    }

    @Override
    public void run() {
        if (webView != null && script != null) webView.evaluateJavascript(script, null);
    }
}
