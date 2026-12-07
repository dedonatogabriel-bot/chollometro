**Búsquedas guardadas y avisos (v0.3.0).** Tras una búsqueda aparece el marcador «Guardar búsqueda». La app la revisa
sola cada hora (configurable: 30 min, 1, 2 o 6 h) y te avisa con UNA notificación agrupada cuando hay anuncios NUEVOS que
cumplen tu precio objetivo y/o son «Chollo» (sin banderas graves, ni reservados/vendidos). Cada anuncio se avisa una sola
vez. Horas de silencio (por defecto 23:00–08:00): no se pierde nada, se avisa al terminar. Si una búsqueda falla 3 veces
seguidas te avisa una vez. El botón del marcador abre la lista, con «Revisar ahora» en la extensión.

- Extensión: alarma cada hora mientras Chrome/Edge esté abierto; solo usa HTTP (no abre pestañas ocultas por sorpresa).
- Android: tarea periódica (WorkManager) que usa el mismo código en un WebView sin pantalla; solo HTTP. Acepta el permiso de
  notificaciones y pon la batería de Chollómetro en «Sin restricciones» para que Android no la detenga.
- Todocolección en PC y Back Market en el móvil necesitan navegador oculto y no se revisan en segundo plano.

Android: instala el `.apk` encima. Extensión: descomprime el `.zip` encima y recarga en `edge://extensions`.
