package es.chollometro.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import org.json.JSONObject;

/** Notificaciones locales de Chollómetro (chollos y fallos persistentes). */
final class Avisos {
    private Avisos() {}

    static void canal(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationChannel ch = new NotificationChannel(RevisionWorker.CANAL, "Chollos", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Avisos de las búsquedas guardadas");
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    static void mostrar(Context c, JSONObject a) throws Exception {
        canal(c);
        String url = a.optString("url", "");
        Intent i = url.startsWith("https://") ? new Intent(Intent.ACTION_VIEW, Uri.parse(url)) : new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, (int) (System.currentTimeMillis() & 0xfffffff), i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        boolean chollos = "chollos".equals(a.optString("tipo"));
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, RevisionWorker.CANAL)
            .setSmallIcon(android.R.drawable.ic_menu_search)
            .setContentTitle(a.optString("titulo"))
            .setContentText(a.optString("cuerpo"))
            .setStyle(new NotificationCompat.BigTextStyle().bigText(a.optString("cuerpo")))
            .setPriority(chollos ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(pi)
            .setAutoCancel(true);
        try {
            NotificationManagerCompat.from(c).notify((int) (System.currentTimeMillis() & 0x7fffffff), b.build());
        } catch (SecurityException e) {
            // Sin permiso de notificaciones: no se puede avisar.
        }
    }
}
