package app.qrh.reader;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;

/**
 * Small top-level JS bridge: opens https links and starts native HTTP requests.
 * Network work is kept in separate top-level classes to stay D8-friendly.
 */
public class WebBridge {
    private final android.app.Activity activity;
    private final WebView webView;
    private final FolderPicker folderPicker;

    public WebBridge(android.app.Activity activity, WebView webView, FolderPicker folderPicker) {
        this.activity = activity;
        this.webView = webView;
        this.folderPicker = folderPicker;
    }

    @JavascriptInterface
    public void openUrl(String url) {
        if (url == null || !url.startsWith("https://")) return;
        try {
            android.content.Intent intent = new android.content.Intent(
                    android.content.Intent.ACTION_VIEW,
                    android.net.Uri.parse(url)
            );
            intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(intent);
        } catch (Exception ignored) {
            /* No browser or the link could not be opened. */
        }
    }

    @JavascriptInterface
    public void pickFolder() {
        if (folderPicker != null) folderPicker.pick();
    }

    @JavascriptInterface
    public void httpRequest(String requestId, String url, String method, String headersJson, String body) {
        if (requestId == null || requestId.length() == 0) return;
        new Thread(new HttpRequestTask(this, requestId, url, method, headersJson, body, false)).start();
    }

    @JavascriptInterface
    public void httpRequestBase64(String requestId, String url, String method, String headersJson, String bodyBase64) {
        if (requestId == null || requestId.length() == 0) return;
        new Thread(new HttpRequestTask(this, requestId, url, method, headersJson, bodyBase64, true)).start();
    }

    void resolve(String requestId, int status, String body, String headersJson, String error) {
        if (webView == null) return;
        String script =
                "window.QRHAndroidHttp&&window.QRHAndroidHttp.resolve(" +
                        quote(requestId) + "," +
                        status + "," +
                        quote(body == null ? "" : body) + "," +
                        quote(headersJson == null ? "{}" : headersJson) + "," +
                        quote(error == null ? "" : error) + ");";
        webView.post(new JsCallback(webView, script));
    }

    private static String quote(String value) {
        try {
            return org.json.JSONObject.quote(value == null ? "" : value);
        } catch (Throwable error) {
            return "\"\"";
        }
    }
}
