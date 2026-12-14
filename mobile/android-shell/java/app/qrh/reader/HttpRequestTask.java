package app.qrh.reader;

import android.util.Base64;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * Performs one native HTTP(S) GET/POST request for the WebView.
 * This bypasses browser CORS restrictions; only http/https and GET/POST are accepted.
 */
public class HttpRequestTask implements Runnable {
    private static final int MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
    private final WebBridge bridge;
    private final String requestId;
    private final String urlString;
    private final String method;
    private final String headersJson;
    private final String body;
    private final boolean base64Body;

    public HttpRequestTask(WebBridge bridge, String requestId, String url,
                           String method, String headersJson, String body, boolean base64Body) {
        this.bridge = bridge;
        this.requestId = requestId;
        this.urlString = url;
        this.method = method;
        this.headersJson = headersJson;
        this.body = body;
        this.base64Body = base64Body;
    }

    @Override
    public void run() {
        HttpURLConnection connection = null;
        try {
            URL url = new URL(String.valueOf(urlString));
            String protocol = url.getProtocol();
            if (!"http".equalsIgnoreCase(protocol) && !"https".equalsIgnoreCase(protocol)) {
                throw new IllegalArgumentException("只支持 http / https");
            }
            String requestMethod = method == null ? "GET" : method.toUpperCase();
            if (!"GET".equals(requestMethod) && !"POST".equals(requestMethod)) {
                throw new IllegalArgumentException("只支持 GET / POST");
            }
            connection = (HttpURLConnection) url.openConnection();
            connection.setRequestMethod(requestMethod);
            connection.setConnectTimeout(30000);
            connection.setReadTimeout(180000);
            connection.setInstanceFollowRedirects(true);
            connection.setUseCaches(false);

            JSONObject headers = new JSONObject(headersJson == null ? "{}" : headersJson);
            Iterator<String> keys = headers.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                String value = headers.optString(key, "");
                if (key.length() > 0) connection.setRequestProperty(key, value);
            }

            if ("POST".equals(requestMethod)) {
                byte[] bytes = base64Body
                        ? Base64.decode(body == null ? "" : body, Base64.DEFAULT)
                        : (body == null ? "" : body).getBytes(StandardCharsets.UTF_8);
                connection.setDoOutput(true);
                OutputStream output = connection.getOutputStream();
                try {
                    output.write(bytes);
                } finally {
                    output.close();
                }
            }

            int status = connection.getResponseCode();
            InputStream input = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            String responseBody = readLimited(input);

            JSONObject responseHeaders = new JSONObject();
            Map<String, List<String>> headerFields = connection.getHeaderFields();
            if (headerFields != null) {
                for (Map.Entry<String, List<String>> entry : headerFields.entrySet()) {
                    if (entry.getKey() == null || entry.getValue() == null || entry.getValue().isEmpty()) continue;
                    responseHeaders.put(entry.getKey().toLowerCase(), entry.getValue().get(0));
                }
            }
            bridge.resolve(requestId, status, responseBody, responseHeaders.toString(), "");
        } catch (Throwable error) {
            String message = error.getMessage();
            if (message == null || message.length() == 0) message = error.getClass().getSimpleName();
            bridge.resolve(requestId, 0, "", "{}", message);
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private String readLimited(InputStream input) throws Exception {
        if (input == null) return "";
        StringBuilder builder = new StringBuilder();
        try {
            BufferedReader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8));
            char[] buffer = new char[8192];
            int read;
            int total = 0;
            while ((read = reader.read(buffer)) >= 0) {
                total += read;
                if (total > MAX_RESPONSE_BYTES) throw new IllegalStateException("接口返回内容超过 5 MB");
                builder.append(buffer, 0, read);
            }
        } finally {
            input.close();
        }
        return builder.toString();
    }
}
