package ao.estrato.lims;

import android.app.Activity;
import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.graphics.Color;
import android.view.WindowInsets;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.time.LocalDate;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://estrato.local/";
    private static final String ENTRY = ORIGIN + "index.html";
    private static final String ALIAS = "estrato-offline-v1";
    private static final int SAVE_CODE = 102;
    private static final int CAMERA_CODE = 104;
    private static final int TRANSFER_SIZE = 256 * 1024;
    private static final int MAX_TRANSFER = 128 * 1024 * 1024;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private WebView web;
    private AtomicFile vault;
    private String saveId;
    private byte[] saveBytes;
    private PermissionRequest pendingCamera;
    private byte[] vaultRead;
    private final Map<String, Upload> uploads = new HashMap<>();

    private static final class Upload {
        final byte[] bytes;
        int used;
        Upload(int size) { bytes = new byte[size]; }
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(16, 42, 55));
        getWindow().setNavigationBarColor(Color.rgb(16, 42, 55));
        web = new WebView(this);
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            web.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets inset = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                view.setPadding(inset.left, inset.top, inset.right, inset.bottom);
                return insets;
            });
        }
        vault = new AtomicFile(new File(getFilesDir(), "laboratorio.vault"));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setSupportMultipleWindows(false);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        web.addJavascriptInterface(new Bridge(), "EstratoAndroid");
        web.setWebChromeClient(new android.webkit.WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                Uri origin = request.getOrigin();
                String[] resources = request.getResources();
                if (!"https".equals(origin.getScheme()) || !"estrato.local".equals(origin.getHost()) ||
                    (origin.getPort() != -1 && origin.getPort() != 443) || resources.length != 1 ||
                    !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0])) {
                    request.deny();
                    return;
                }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(resources);
                } else if (pendingCamera == null) {
                    pendingCamera = request;
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_CODE);
                } else request.deny();
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingCamera == request) pendingCamera = null;
            }
            @Override public boolean onShowFileChooser(WebView view, android.webkit.ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileChooser != null) fileChooser.onReceiveValue(null);
                fileChooser = cb;
                try { startActivityForResult(params.createIntent(), 103); return true; }
                catch (RuntimeException ex) { fileChooser = null; cb.onReceiveValue(null); return true; }
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !ENTRY.equals(request.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ORIGIN)) {
                    String path = url.substring(ORIGIN.length());
                    if (path.matches("(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_.-]+") && !path.contains("..")) {
                        try {
                            String mime = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" :
                                path.endsWith(".wasm") ? "application/wasm" :
                                path.endsWith(".ttf") ? "font/ttf" : "text/html";
                            InputStream body = getAssets().open("web/" + path);
                            return new WebResourceResponse(mime, "UTF-8", 200, "OK",
                                Collections.singletonMap("X-Content-Type-Options", "nosniff"), body);
                        } catch (IOException ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
                    new ByteArrayInputStream(new byte[0]));
            }
        });
        setContentView(web);
        web.loadUrl(ENTRY);
    }
    private android.webkit.ValueCallback<Uri[]> fileChooser;

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] result) {
        super.onRequestPermissionsResult(requestCode, permissions, result);
        if (requestCode != CAMERA_CODE || pendingCamera == null) return;
        PermissionRequest request = pendingCamera;
        pendingCamera = null;
        if (result.length>0 && result[0]==PackageManager.PERMISSION_GRANTED) request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else request.deny();
    }

    private SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey)store.getKey(ALIAS, null);
        KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).build());
        return gen.generateKey();
    }

    private byte[] protect(byte[] raw) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        byte[] iv = c.getIV(), sealed = c.doFinal(raw);
        byte[] out = new byte[1 + iv.length + sealed.length];
        out[0] = (byte)iv.length;
        System.arraycopy(iv, 0, out, 1, iv.length);
        System.arraycopy(sealed, 0, out, 1 + iv.length, sealed.length);
        return out;
    }

    private byte[] reveal(byte[] raw) throws Exception {
        if (raw.length < 29 || raw[0] != 12) throw new IOException("Cópia local corrompida.");
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, raw, 1, raw[0]));
        return c.doFinal(raw, 1 + raw[0], raw.length - 1 - raw[0]);
    }

    private void atomicWrite(AtomicFile file, byte[] data) throws IOException {
        FileOutputStream out = file.startWrite();
        try { out.write(data); file.finishWrite(out); }
        catch (IOException e) { file.failWrite(out); throw e; }
    }

    private void persist(byte[] value) throws Exception {
        byte[] data = protect(value);
        if (vault.getBaseFile().exists()) {
            File backup = new File(getFilesDir(), "backups/" + LocalDate.now() + ".vault");
            if (!backup.exists()) atomicWrite(new AtomicFile(backup), vault.readFully());
        }
        atomicWrite(vault, data);
    }

    private final class Bridge {
        @JavascriptInterface public void dispatch(String message) {
            if (message == null || message.length() > 48 * 1024 * 1024) return;
            worker.submit(() -> {
                String id = "";
                try {
                    JSONObject cmd = new JSONObject(message);
                    id = cmd.getString("id");
                    String action = cmd.getString("action");
                    switch (action) {
                        case "vault-open":
                            vaultRead = vault.getBaseFile().exists() ? reveal(vault.readFully()) : null;
                            reply(id, vaultRead == null ? 0 : vaultRead.length, null);
                            break;
                        case "vault-read":
                            int offset = cmd.getInt("data");
                            if (vaultRead == null || offset < 0 || offset >= vaultRead.length) throw new IOException("Posição de leitura inválida.");
                            reply(id,Base64.encodeToString(vaultRead,offset,Math.min(TRANSFER_SIZE,vaultRead.length-offset),Base64.NO_WRAP),null);
                            break;
                        case "vault-close":
                            vaultRead = null;
                            reply(id,true,null);
                            break;
                        case "upload-open":
                            JSONObject request = cmd.getJSONObject("data");
                            int size = request.getInt("length");
                            String token = request.getString("transfer");
                            if (size < 0 || size > MAX_TRANSFER || uploads.size() >= 2 || uploads.containsKey(token)) {
                                throw new IOException("Capacidade de transferência excedida.");
                            }
                            uploads.put(token,new Upload(size));
                            reply(id,true,null);
                            break;
                        case "upload-part":
                            JSONObject part = cmd.getJSONObject("data");
                            Upload upload = uploads.get(part.getString("transfer"));
                            byte[] chunk = Base64.decode(part.getString("content"),Base64.NO_WRAP);
                            if (upload == null || chunk.length > TRANSFER_SIZE || chunk.length > upload.bytes.length-upload.used) {
                                throw new IOException("Bloco de transferência inválido.");
                            }
                            System.arraycopy(chunk,0,upload.bytes,upload.used,chunk.length);
                            upload.used += chunk.length;
                            reply(id,true,null);
                            break;
                        case "upload-close":
                            uploads.remove(cmd.getString("data"));
                            reply(id,true,null);
                            break;
                        case "upload-vault":
                            persist(uploadedBytes(cmd.getJSONObject("data")));
                            reply(id, true, null);
                            break;
                        case "persist":
                            persist(Base64.decode(cmd.getString("data"),Base64.NO_WRAP));
                            reply(id,true,null);
                            break;
                        case "pdf":
                        case "print":
                            JSONObject options = cmd.getJSONObject("data");
                            print(id, options.getString("name"), options.optBoolean("landscape"));
                            break;
                        case "save":
                        case "upload-save":
                            JSONObject output = cmd.getJSONObject("data");
                            save(id,output,action.equals("upload-save") ? uploadedBytes(output) :
                                Base64.decode(output.getString("content"),Base64.NO_WRAP));
                            break;
                        default:
                            throw new IOException("Operação local desconhecida.");
                    }
                } catch (Exception ex) { reply(id, null, ex.getMessage()); }
            });
        }
    }

    private byte[] uploadedBytes(JSONObject data) throws Exception {
        Upload upload = uploads.remove(data.getString("transfer"));
        if (upload == null || upload.used != upload.bytes.length) throw new IOException("Transferência incompleta.");
        return upload.bytes;
    }

    private void print(String id, String name, boolean landscape) {
        runOnUiThread(() -> {
            try {
                PrintManager manager = (PrintManager)getSystemService(PRINT_SERVICE);
                PrintAttributes.MediaSize size = PrintAttributes.MediaSize.ISO_A4;
                manager.print(name, web.createPrintDocumentAdapter(name), new PrintAttributes.Builder()
                    .setMediaSize(landscape ? size.asLandscape() : size).setMinMargins(new PrintAttributes.Margins(0, 0, 0, 0)).build());
                reply(id, true, null);
            } catch (RuntimeException ex) { reply(id, null, ex.getMessage()); }
        });
    }

    private void save(String id, JSONObject data, byte[] content) throws Exception {
        String name = data.getString("name");
        String mime = data.getString("mime");
        runOnUiThread(() -> {
            if (saveId != null) { reply(id, null, "Conclua a exportação em curso."); return; }
            try {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime).putExtra(Intent.EXTRA_TITLE, name);
                saveId = id;
                saveBytes = content;
                startActivityForResult(intent, SAVE_CODE);
            } catch (RuntimeException ex) {
                saveId = null;
                saveBytes = null;
                reply(id, null, ex.getMessage());
            }
        });
    }

    @Override protected void onActivityResult(int code, int result, Intent intent) {
        super.onActivityResult(code, result, intent);
        if (code == 103 && fileChooser != null) {
            fileChooser.onReceiveValue(android.webkit.WebChromeClient.FileChooserParams.parseResult(result, intent));
            fileChooser = null;
        }
        if (code != SAVE_CODE || saveId == null) return;
        String id = saveId;
        byte[] data = saveBytes;
        saveId = null;
        saveBytes = null;
        if (result != RESULT_OK || intent == null || intent.getData() == null) { reply(id, false, null); return; }
        Uri target = intent.getData();
        worker.submit(() -> {
            try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                if (out == null) throw new IOException("Não foi possível abrir o ficheiro de destino.");
                out.write(data);
                reply(id, true, null);
            } catch (IOException ex) { reply(id, null, ex.getMessage()); }
        });
    }

    private void reply(String id, Object data, String error) {
        runOnUiThread(() -> {
            try {
                JSONObject value = new JSONObject().put("id", id).put("value", data == null ? JSONObject.NULL : data)
                    .put("error", error == null ? JSONObject.NULL : error);
                web.evaluateJavascript("window.estratoResponse(" + value.toString() + ")", null);
            } catch (Exception ignored) { }
        });
    }

    @Override protected void onDestroy() {
        worker.shutdown();
        web.removeJavascriptInterface("EstratoAndroid");
        web.destroy();
        super.onDestroy();
    }
}
