package es.chollometro.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

/**
 * Revisión periódica de las búsquedas guardadas. Carga bg.js (el mismo núcleo que la app) en un WebView
 * sin pantalla; la red, el almacén y las notificaciones los presta este lado nativo.
 */
public class RevisionWorker extends Worker {
    static final String TAG = "Chollometro";
    static final String PREFS = "chollometro";
    static final String CANAL = "chollos";

    private final ExecutorService red = Executors.newFixedThreadPool(4);
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final CountDownLatch fin = new CountDownLatch(1);
    private WebView wv;

    public RevisionWorker(@NonNull Context c, @NonNull WorkerParameters p) {
        super(c, p);
    }

    @NonNull
    @Override
    public Result doWork() {
        ui.post(this::arrancar);
        try {
            if (!fin.await(4, TimeUnit.MINUTES)) Log.w(TAG, "Revisión: tiempo agotado");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            ui.post(this::limpiar);
            red.shutdownNow();
        }
        return Result.success();
    }

    private void limpiar() {
        if (wv != null) {
            wv.stopLoading();
            wv.destroy();
            wv = null;
        }
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void arrancar() {
        try {
            final String script = leerAsset("public/bg.js");
            wv = new WebView(getApplicationContext());
            WebSettings s = wv.getSettings();
            s.setJavaScriptEnabled(true);
            s.setLoadsImagesAutomatically(false);
            wv.addJavascriptInterface(new Puente(), "Nativo");
            wv.setWebViewClient(new WebViewClient() {
                @Override
                public void onPageFinished(WebView v, String url) {
                    v.evaluateJavascript(script, null);
                }
            });
            wv.loadDataWithBaseURL("https://chollometro.invalid/", "<html><body></body></html>", "text/html", "utf-8", null);
        } catch (Exception e) {
            Log.e(TAG, "Revisión: no pude arrancar", e);
            fin.countDown();
        }
    }

    private String leerAsset(String ruta) throws Exception {
        try (InputStream in = getApplicationContext().getAssets().open(ruta)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
            return out.toString("UTF-8");
        }
    }

    /** Lo que ve el JavaScript de bg.js como `Nativo`. */
    class Puente {
        @JavascriptInterface
        public void http(final int id, final String peticion) {
            red.execute(() -> {
                String respuesta;
                try {
                    respuesta = peticionHttp(new JSONObject(peticion)).toString();
                } catch (Exception e) {
                    respuesta = "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage() != null ? e.getMessage() : e.toString())) + "}";
                }
                final String r = respuesta;
                ui.post(() -> {
                    if (wv != null) wv.evaluateJavascript("window.__http(" + id + "," + JSONObject.quote(r) + ")", null);
                });
            });
        }

        @JavascriptInterface
        public String leer(String clave) {
            return getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(clave, null);
        }

        @JavascriptInterface
        public void escribir(String clave, String valor) {
            getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(clave, valor).apply();
        }

        @JavascriptInterface
        public void notificar(String aviso) {
            try {
                Avisos.mostrar(getApplicationContext(), new JSONObject(aviso));
            } catch (Exception e) {
                Log.e(TAG, "Aviso", e);
            }
        }

        @JavascriptInterface
        public void registrar(String texto) {
            Log.i(TAG, texto);
        }

        @JavascriptInterface
        public void terminar() {
            fin.countDown();
        }
    }

    static JSONObject peticionHttp(JSONObject p) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(p.getString("url")).openConnection();
        int timeout = p.optInt("timeoutMs", 10000);
        c.setConnectTimeout(timeout);
        c.setReadTimeout(timeout);
        c.setInstanceFollowRedirects(true);
        c.setRequestMethod(p.optString("method", "GET"));
        JSONObject h = p.optJSONObject("headers");
        if (h != null) {
            for (Iterator<String> it = h.keys(); it.hasNext(); ) {
                String k = it.next();
                // Con Accept-Encoding propio HttpURLConnection no descomprime solo.
                if (!k.equalsIgnoreCase("accept-encoding")) c.setRequestProperty(k, h.getString(k));
            }
        }
        String cuerpo = p.optString("body", null);
        if (cuerpo != null && !cuerpo.isEmpty()) {
            c.setDoOutput(true);
            try (OutputStream o = c.getOutputStream()) {
                o.write(cuerpo.getBytes(StandardCharsets.UTF_8));
            }
        }
        int status = c.getResponseCode();
        InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
        String texto = "";
        if (in != null) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
            texto = out.toString("UTF-8");
        }
        JSONObject r = new JSONObject();
        r.put("status", status);
        r.put("body", texto);
        r.put("url", c.getURL().toString());
        JSONObject hs = new JSONObject();
        for (String k : c.getHeaderFields().keySet()) {
            if (k != null) hs.put(k.toLowerCase(), c.getHeaderField(k));
        }
        r.put("headers", hs);
        return r;
    }
}
