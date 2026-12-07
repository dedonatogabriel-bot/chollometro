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
}
