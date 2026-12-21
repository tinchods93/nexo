# Publicar sin cortar sesiones

La oficina de Lightsail usa `nexo-actualizar.timer` cada dos minutos. El servicio ejecuta **una copia instalada** de [nexo-actualizar](nexo-actualizar). Mergear el script en GitHub por sí solo no reemplaza la copia del sistema.

## Primera instalación en Lightsail

1. Antes del primer merge a `main`, copiar el script revisado de esta rama al servidor como `~/nexo-actualizar`, con finales de línea LF. Pausar el temporizador y esperar a que termine cualquier actualización en curso. Estos pasos dejan la oficina en línea.

```bash
sudo systemctl stop nexo-actualizar.timer
systemctl is-active nexo-actualizar.service  # esperar hasta que esté inactive
bash -n ~/nexo-actualizar
sudo cp -p /usr/local/sbin/nexo-actualizar /usr/local/sbin/nexo-actualizar.prev
sudo install -o root -g root -m 0755 ~/nexo-actualizar /usr/local/sbin/nexo-actualizar
```

2. Después del merge a `main`, preparar el paquete mientras sigue atendiendo la versión anterior. Usar el SHA completo del merge. Si falla la preparación, mantener la versión actual.

```bash
SHA=... # 40 caracteres
sudo env EXPECTED_SHA="$SHA" NEXO_PREPARAR=1 /usr/local/sbin/nexo-actualizar
```

3. La versión anterior carece del control de conexiones. Solo esta primera vez, coordinar una ventana con la oficina vacía, detener Nexo e instalar el paquete preparado. El modo inicial exige que el servicio esté inactivo. Ante un error, arrancar el servicio anterior si quedó detenido y revisar los logs antes de reactivar el temporizador.

```bash
sudo systemctl stop nexo
sudo env EXPECTED_SHA="$SHA" NEXO_INICIAL=1 /usr/local/sbin/nexo-actualizar
systemctl is-active nexo
sudo cat /opt/nexo/VERSION
# Verificar el acceso a la oficina y que VERSION coincide con el merge
sudo systemctl start nexo-actualizar.timer
```

Los cambios futuros al propio script deben revisarse e instalarse explícitamente. El temporizador nunca ejecuta como root un script descargado desde el nuevo paquete.

## Funcionamiento habitual

- Cada ciclo compila el último `main` si falta el paquete. Compara los archivos del paquete con los del proceso en memoria, incluso si hubo varios merges mientras esperaba.
- Para cambios de interfaz en `frontend/` y `public/`, se intercambia el paquete y el proceso carga los archivos nuevos sin reiniciarse. El cliente recibe un aviso por WebSocket. Puede posponerlo y actualizar desde **Mi perfil**. La recarga voluntaria sale de la llamada de esa persona. Si hay un plano sin publicar debe guardarlo o descartarlo antes.
- La página y los módulos diferidos usan rutas por versión. Cada pestaña conectada sigue usando su versión. Se conservan los recursos anteriores dos minutos más para reconexiones y se comparten los archivos idénticos en memoria.
- Los cambios en `public/plan.js` también afectan al servidor. Cambios en backend, dependencias, configuración u otros archivos sin clasificar requieren reiniciar. Los cambios mixtos esperan juntos. Mantener compatibles los mensajes de clientes anteriores en cambios exclusivos de interfaz.
- Si hay algún WebSocket abierto, incluso autenticándose, o hubo una salida hace menos de 15 segundos, se conserva la versión actual. El temporizador vuelve a evaluar en el ciclo siguiente. Una pestaña abierta puede mantener la actualización pendiente indefinidamente.
- Cuando Nexo está vacío, el servidor bloquea nuevas conexiones durante el cambio. Si el actualizador se interrumpe antes de reiniciar, el bloqueo vence al minuto. El control usa loopback y el secreto local de control del proceso. Si no se puede comprobar el estado se cancela la publicación.
- Si falla la verificación posterior, se restaura el paquete anterior. En la vía de frontend la restauración también es en caliente. El SHA fallido queda registrado en `/var/lib/nexo-actualizar/fallida`.

Para comprobar el estado, usar `sudo journalctl -u nexo-actualizar.service -n 40` y `sudo cat /opt/nexo/VERSION`. Para probar localmente, ejecutar `npm run build`, `node --test test/releases.test.mjs` y `node smoke-updates.cjs`. Las pruebas usan carpetas temporales y Chrome con micrófono simulado.
