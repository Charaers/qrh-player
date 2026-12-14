package app.qrh.reader;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * 刷题台 Android 壳：离线 WebView 加载 assets/index.html。
 * 页面内部负责题库导入、判题、复习与本地存储，不需要任何网络权限。
 */
public class MainActivity extends Activity {
    private WebView webView;
    private FileChooserClient fileChooserClient;
    private FolderPicker folderPicker;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        fileChooserClient = new FileChooserClient(this);
        folderPicker = new FolderPicker(this, webView);
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(fileChooserClient);
        webView.addJavascriptInterface(new WebBridge(this, webView, folderPicker), "QRHAndroid");

        webView.loadUrl("file:///android_asset/index.html");
        setContentView(webView);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (folderPicker != null && folderPicker.handleActivityResult(requestCode, resultCode, data)) {
            return;
        }
        if (fileChooserClient != null && fileChooserClient.handleActivityResult(requestCode, resultCode, data)) {
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView != null && webView.canGoBack()) {
            webView.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
