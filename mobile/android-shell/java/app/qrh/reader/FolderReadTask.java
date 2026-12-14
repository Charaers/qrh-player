package app.qrh.reader;

import android.app.Activity;
import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * Recursively reads a selected document tree and streams files to JS one by one.
 * Limits prevent a huge folder from exhausting WebView memory.
 */
public class FolderReadTask implements Runnable {
    private static final int MAX_FILES = 300;
    private static final int MAX_FILE_BYTES = 20 * 1024 * 1024;
    private static final int MAX_TOTAL_BYTES = 40 * 1024 * 1024;
    private static final int MAX_DEPTH = 10;

    private final FolderPicker picker;
    private final Activity activity;
    private final Uri treeUri;
    private int fileCount = 0;
    private int totalBytes = 0;
    private boolean truncated = false;

    public FolderReadTask(FolderPicker picker, Activity activity, Uri treeUri) {
        this.picker = picker;
        this.activity = activity;
        this.treeUri = treeUri;
    }

    @Override
    public void run() {
        JSONObject info = new JSONObject();
        String error = "";
        try {
            String rootId = DocumentsContract.getTreeDocumentId(treeUri);
            String rootName = readDisplayName(rootId, "文件夹");
            walk(rootId, rootName, 0);
        } catch (Throwable failure) {
            String message = failure.getMessage();
            error = message == null || message.length() == 0 ? failure.getClass().getSimpleName() : message;
        }
        try {
            info.put("cancelled", false);
            info.put("count", fileCount);
            info.put("truncated", truncated);
            info.put("error", error);
        } catch (Throwable ignored) {
            /* JSONObject.put only throws on impossible values here. */
        }
        picker.deliverDone(info.toString());
    }

    private String readDisplayName(String documentId, String fallback) {
        Cursor cursor = null;
        try {
            Uri uri = DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId);
            cursor = activity.getContentResolver().query(
                    uri,
                    new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME},
                    null,
                    null,
                    null
            );
            if (cursor != null && cursor.moveToFirst()) {
                String name = cursor.getString(0);
                if (name != null && name.length() > 0) return name;
            }
        } catch (Throwable ignored) {
            /* Fall back to a generic name. */
        } finally {
            if (cursor != null) cursor.close();
        }
        return fallback;
    }

    private void walk(String parentId, String parentPath, int depth) throws Exception {
        if (fileCount >= MAX_FILES || totalBytes >= MAX_TOTAL_BYTES) {
            truncated = true;
            return;
        }
        if (depth > MAX_DEPTH) {
            truncated = true;
            return;
        }
        ContentResolver resolver = activity.getContentResolver();
        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, parentId);
        Cursor cursor = null;
        try {
            cursor = resolver.query(
                    childrenUri,
                    new String[]{
                            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                            DocumentsContract.Document.COLUMN_MIME_TYPE,
                            DocumentsContract.Document.COLUMN_SIZE
                    },
                    null,
                    null,
                    null
            );
            if (cursor == null) return;
            while (cursor.moveToNext()) {
                if (fileCount >= MAX_FILES || totalBytes >= MAX_TOTAL_BYTES) {
                    truncated = true;
                    break;
                }
                String documentId = cursor.getString(0);
                String name = cursor.getString(1);
                String mime = cursor.getString(2);
                long size = cursor.isNull(3) ? -1 : cursor.getLong(3);
                if (documentId == null) continue;
                if (name == null || name.length() == 0) name = "未命名";
                String path = parentPath + "/" + name;
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                    walk(documentId, path, depth + 1);
                    continue;
                }
                if (size > MAX_FILE_BYTES) {
                    truncated = true;
                    continue;
                }
                if (size > 0 && totalBytes + size > MAX_TOTAL_BYTES) {
                    truncated = true;
                    break;
                }
                byte[] bytes = readBytes(documentId);
                if (bytes == null) {
                    truncated = true;
                    continue;
                }
                if (totalBytes + bytes.length > MAX_TOTAL_BYTES) {
                    truncated = true;
                    break;
                }
                JSONObject item = new JSONObject();
                item.put("name", name);
                item.put("path", path);
                item.put("mime", mime == null ? "application/octet-stream" : mime);
                item.put("size", bytes.length);
                item.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP));
                picker.deliverFile(item.toString());
                totalBytes += bytes.length;
                fileCount += 1;
            }
        } finally {
            if (cursor != null) cursor.close();
        }
    }

    private byte[] readBytes(String documentId) {
        InputStream input = null;
        try {
            Uri uri = DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId);
            input = activity.getContentResolver().openInputStream(uri);
            if (input == null) return null;
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int read;
            int total = 0;
            while ((read = input.read(buffer)) >= 0) {
                total += read;
                if (total > MAX_FILE_BYTES) return null;
                output.write(buffer, 0, read);
            }
            return output.toByteArray();
        } catch (Throwable error) {
            return null;
        } finally {
            if (input != null) {
                try {
                    input.close();
                } catch (Throwable ignored) {
                    /* Nothing else to do. */
                }
            }
        }
    }
}
