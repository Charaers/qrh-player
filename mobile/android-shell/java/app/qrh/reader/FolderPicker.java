package app.qrh.reader;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;

import org.json.JSONObject;

/**
 * Opens Android's document-tree picker and streams selected files back to JS.
 * Files are delivered one at a time to avoid one huge evaluateJavascript payload.
 */
public class FolderPicker {
    public static final int REQUEST_FOLDER_CHOOSER = 1002;
    private final Activity activity;
    private final WebView webView;

    public FolderPicker(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    public void pick() {
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            activity.startActivityForResult(intent, REQUEST_FOLDER_CHOOSER);
        } catch (Throwable error) {
            deliverDone("{\"cancelled\":false,\"count\":0,\"truncated\":false,\"error\":\"无法打开文件夹选择器\"}");
        }
    }

    public boolean handleActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQUEST_FOLDER_CHOOSER) return false;
        if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) {
            deliverDone("{\"cancelled\":true,\"count\":0,\"truncated\":false,\"error\":\"\"}");
            return true;
        }
        Uri treeUri = data.getData();
        try {
            activity.getContentResolver().takePersistableUriPermission(
                    treeUri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
            );
        } catch (Throwable ignored) {
            /* Not every provider supports persistable permissions. */
        }
        new Thread(new FolderReadTask(this, activity, treeUri)).start();
        return true;
    }

    public void deliverFile(String itemJson) {
        evaluate("window.QRHAndroidFolder&&window.QRHAndroidFolder.file(" + itemJson + ");");
    }

    public void deliverDone(String infoJson) {
        evaluate("window.QRHAndroidFolder&&window.QRHAndroidFolder.done(" + infoJson + ");");
    }

    private void evaluate(final String script) {
        if (webView == null) return;
        webView.post(new JsCallback(webView, script));
    }
}
