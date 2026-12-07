package es.chollometro.app;

import android.annotation.SuppressLint;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;

/**
 * Navegador oculto: carga una página en un WebView invisible (detrás de la app), como un navegador
 * normal con JavaScript y cookies, y devuelve su HTML renderizado. Sirve para webs que exigen JS o
 * que bloquean clientes HTTP simples. No inicia sesión ni rellena nada.
 */
@CapacitorPlugin(name = "Navegador")
public class NavegadorPlugin extends Plugin {

    private final Handler ui = new Handler(Looper.getMainLooper());

    @SuppressLint("SetJavaScriptEnabled")
    @PluginMethod
    public void cargar(final PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("URL no válida");
            return;
        }
        final int timeoutMs = call.getInt("timeoutMs", 20000);
        final int esperaMs = call.getInt("esperaMs", 1500);

        getActivity().runOnUiThread(() -> {
            final WebView wv = new WebView(getContext());
            final boolean[] terminado = { false };
            final ViewGroup raiz = (ViewGroup) getActivity().getWindow().getDecorView();

            WebSettings s = wv.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setLoadsImagesAutomatically(false); // más rápido: no hacen falta las imágenes
            // User-Agent de Chrome para Android, sin la marca "; wv" de WebView.
            s.setUserAgentString(s.getUserAgentString().replace("; wv", ""));
            CookieManager.getInstance().setAcceptCookie(true);
            CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true);

            final Runnable limpiar = () -> {
                try {
                    raiz.removeView(wv);
                } catch (Exception ignored) {}
                wv.stopLoading();
                wv.destroy();
            };

            final Runnable timeout = () -> {
                if (terminado[0]) return;
                terminado[0] = true;
                limpiar.run();
                call.reject("La página no cargó a tiempo (" + timeoutMs + " ms)");
            };

            wv.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    return false; // seguir redirecciones dentro del WebView oculto
                }

                @Override
                public void onPageFinished(WebView view, String finalUrl) {
                    ui.postDelayed(() -> {
                        if (terminado[0]) return;
                        view.evaluateJavascript("document.documentElement.outerHTML", (valor) -> {
                            if (terminado[0]) return;
                            terminado[0] = true;
                            ui.removeCallbacks(timeout);
                            try {
                                String html = new JSONArray("[" + valor + "]").getString(0);
                                JSObject r = new JSObject();
                                r.put("html", html);
                                r.put("url", view.getUrl());
                                call.resolve(r);
                            } catch (Exception e) {
                                call.reject("No se pudo leer la página: " + e.getMessage());
                            } finally {
                                limpiar.run();
                            }
                        });
                    }, esperaMs);
                }
            });

            // Tamaño de pantalla real pero transparente y DEBAJO de la app (índice 0): no recibe toques.
            wv.setAlpha(0f);
            wv.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
            raiz.addView(wv, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            ui.postDelayed(timeout, timeoutMs);
            wv.loadUrl(url);
        });
    }

    /** Almacén compartido con la revisión en segundo plano (RevisionWorker lee el mismo SharedPreferences). */
    @PluginMethod
    public void leer(PluginCall call) {
        String clave = call.getString("clave");
        JSObject r = new JSObject();
        r.put("valor", getContext().getSharedPreferences(RevisionWorker.PREFS, Context.MODE_PRIVATE).getString(clave, null));
        call.resolve(r);
    }

    @PluginMethod
    public void escribir(PluginCall call) {
        getContext().getSharedPreferences(RevisionWorker.PREFS, Context.MODE_PRIVATE).edit().putString(call.getString("clave"), call.getString("valor")).apply();
        call.resolve();
    }

    /** Pide el permiso de notificaciones (Android 13+) y programa o cancela la revisión periódica. */
    @PluginMethod
    public void prepararAvisos(PluginCall call) {
        boolean activos = Boolean.TRUE.equals(call.getBoolean("activos", false));
        int cadencia = Math.max(15, call.getInt("cadenciaMin", 60));
        Context c = getContext();
        boolean permiso = true;
        if (activos && Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            permiso = false;
            ActivityCompat.requestPermissions(getActivity(), new String[] { Manifest.permission.POST_NOTIFICATIONS }, 7001);
        }
        WorkManager wm = WorkManager.getInstance(c);
        if (activos) {
            Avisos.canal(c);
            PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(RevisionWorker.class, cadencia, TimeUnit.MINUTES)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build();
            wm.enqueueUniquePeriodicWork("revision", ExistingPeriodicWorkPolicy.UPDATE, req);
        } else {
            wm.cancelUniqueWork("revision");
        }
        JSObject r = new JSObject();
        r.put("permiso", permiso);
        call.resolve(r);
    }

    /** Lanza ya una revisión (la misma que la horaria) y responde cuando termina (máx. 5 min). */
    @PluginMethod
    public void revisarAhora(final PluginCall call) {
        final WorkManager wm = WorkManager.getInstance(getContext());
        final OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(RevisionWorker.class).build();
        wm.enqueue(req);
        new Thread(() -> {
            try {
                for (int i = 0; i < 300; i++) {
                    WorkInfo info = wm.getWorkInfoById(req.getId()).get();
                    if (info != null && info.getState().isFinished()) break;
                    Thread.sleep(1000);
                }
                call.resolve();
            } catch (Exception e) {
                call.reject("No se pudo esperar a la revisión: " + e.getMessage());
            }
        }).start();
    }

    /** Muestra una notificación de prueba para comprobar permisos y canal. */
    @PluginMethod
    public void probarAviso(PluginCall call) {
        try {
            org.json.JSONObject a = new org.json.JSONObject();
            a.put("titulo", "Chollómetro: aviso de prueba");
            a.put("cuerpo", "Si ves esto, las notificaciones funcionan.");
            a.put("tipo", "chollos");
            Avisos.mostrar(getContext(), a);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo mostrar el aviso: " + e.getMessage());
        }
    }
}
