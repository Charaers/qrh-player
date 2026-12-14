package app.qrh.reader;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

/**
 * 让 WebView 里的 <input type="file"> 能打开系统文件选择器。
 * 独立成顶层类，避免 D8 处理匿名内部类时的兼容问题。
 */
public class FileChooserClient extends WebChromeClient {
    public static final int REQUEST_FILE_CHOOSER = 1001;

    private final Activity activity;
    private ValueCallback<Uri[]> callback;

    public FileChooserClient(Activity activity) {
        this.activity = activity;
    }

    @Override
    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback, FileChooserParams params) {
        if (callback != null) {
            callback.onReceiveValue(null);
        }
        callback = filePathCallback;
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivityForResult(intent, REQUEST_FILE_CHOOSER);
            return true;
        } catch (ActivityNotFoundException error) {
            callback = null;
            return false;
        }
    }

    public boolean handleActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQUEST_FILE_CHOOSER || callback == null) return false;
        callback.onReceiveValue(FileChooserParams.parseResult(resultCode, data));
        callback = null;
        return true;
    }
}
