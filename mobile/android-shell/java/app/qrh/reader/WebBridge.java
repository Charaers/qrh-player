package app.qrh.reader;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;

/**
 * 极小的 JS 桥：只允许用系统浏览器打开 https 链接。
 * 独立顶层类，避免 D8 对内部类 / 匿名类的兼容问题。
 */
public class WebBridge {
    private final Activity activity;

    public WebBridge(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void openUrl(String url) {
        if (url == null || !url.startsWith("https://")) return;
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(intent);
        } catch (Exception ignored) {
            /* 设备没有可用浏览器时忽略 */
        }
    }
}
