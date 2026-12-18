# Nexo Equipo

Oficina multijugador para una red local de confianza. Esta versión independiente usa WebSocket para sincronizar el mapa, los avatares y el chat. Incluye voz, pantalla compartida en reuniones y un constructor de salones. El micrófono arranca apagado.

## Entrar en Windows

1. En la PC que hará de servidor, abrí **Iniciar.cmd** y dejá abierta la ventana. Podés volver a entrar en [la oficina local](http://127.0.0.1:4780).
2. Elegí tu nombre y uno de los 12 personajes. Para probar en la misma PC, abrí otra pestaña desde la dirección y elegí otro nombre.
3. Pulsá **Invitar → Copiar enlace** y pasáselo a tus compañeros por privado. Funciona en la misma red local y cambia al reiniciar el servidor. El enlace de 127.0.0.1 solo sirve en la PC anfitriona.
4. Para salir individualmente, abrí tu perfil. Para cerrar el servidor para todos usá **Detener.cmd** o Ctrl+C en su ventana.

Si falta el botón Invitar, comprobá que entraste por 127.0.0.1, que el equipo está conectado por Wi-Fi o cable y que iniciaste la versión de red. Reiniciá el servidor si cambiaste de red. Si otra PC no llega, revisá el aislamiento de clientes en el router y el acceso de Node al puerto TCP 4780 en redes privadas de Windows.

## Prueba por Internet

1. Abrí **Iniciar.cmd** si la oficina no está en marcha. Dejá esa ventana abierta.
2. Abrí **Iniciar Internet.cmd**. El panel del anfitrión está en [127.0.0.1:4781](http://127.0.0.1:4781/). El botón de la oficina que copia el enlace LAN sigue siendo para la red local.
3. En ese panel pulsá **Copiar invitación** y enviá el enlace completo en privado. El dominio solo permite ver la página de entrada. Se necesita también la clave incluida en la invitación para ingresar al mapa. La dirección de la barra del navegador del invitado pierde esa clave al cargar.
4. Para revocar todas las invitaciones y desconectar a los invitados remotos, usá **Cerrar acceso por Internet** en el panel o **Detener Internet.cmd**. Cerrar la pestaña del panel deja el túnel activo. Detener.cmd cierra ambos servicios.

El túnel temporal de Cloudflare usa HTTPS y WSS. El tráfico pasa por Cloudflare y no tiene cifrado de extremo a extremo. El enlace se renueva cada vez que reiniciás el túnel. Los invitados entran al mismo mundo. Solo el anfitrión local tiene el constructor. Los nombres no están verificados. No lo uses para información sensible ni como servicio de producción. Mantené encendida la PC anfitriona.

En una instalación nueva, descargá el ejecutable de Windows x64 desde https://developers.cloudflare.com/tunnel/downloads/ y verificá su SHA-256 con la versión publicada. Guardalo en .bin/cloudflared.exe. El panel usa el puerto de la oficina más uno.

## Usar la oficina

- Caminá con clic, toque, WASD o flechas. Usá +, − y centrar para cambiar el zoom.
- En **Equipo** podés ir hacia alguien o escribirle. También podés hacer clic sobre su avatar. Cambiá tu estado desde tu perfil.
- Usá la carita junto al cuadro de texto para insertar emojis en el cursor. La carita al lado de cada mensaje abre el selector de reacciones.
- Tocá una reacción para sumarte o quitar la tuya. Al pasar el mouse sobre el contador se ven los nombres. Cada persona puede elegir hasta seis emojis diferentes por mensaje. Las reacciones comparten el historial y los destinatarios del mensaje original.
- **Cerca** habilita voz y texto a 92 píxeles de distancia en línea recta dentro del mismo salón. El volumen se atenúa al alejarte. En esta modalidad no se comparte pantalla.
- **Reunión** agrupa a quienes están en la misma ubicación del pin, a cualquier distancia. El monitor de la barra inferior permite compartir pantalla en esa zona. Quienes entren podrán verla. Al salir se corta la transmisión y se retira el chat de la reunión. Solo quienes recibieron los mensajes pueden recuperarlos al volver.
- **Directos** permite hablar por texto con alguien en cualquier salón. Elegí su avatar o usá Equipo. Las reacciones de un mensaje también son privadas.
- En una sala con puerta podés bloquear la entrada. La puerta se desbloquea al salir quien la cerró. El área común de entrada no se bloquea. El micrófono activo sigue tu ubicación, apagalo cuando no quieras hablar.
- Usá HTTPS o la dirección local 127.0.0.1 para los permisos de micrófono y pantalla. El tráfico multimedia es directo entre navegadores mediante WebRTC. En modo de red se usa STUN de Cloudflare. Los participantes pueden conocer datos de red de sus pares. Sin servidor TURN puede fallar la conexión entre redes restrictivas. No se graba audio ni video.

## Construir

1. Como administrador, abrí **Construir → Espacios**. Las casillas tienen los mismos identificadores que el pin superior. Al inicio están marcadas la sala central de reuniones y los estudios Coral y Azul. Para habilitar reuniones en el living, marcá **Living** y pulsá **Publicar plano**.
2. La planta original conserva el dibujo de Nexo. Bajá por la escalera o usá **↓ Taller** para llegar al plano editable. Los talleres nuevos tienen 20 puestos. Los planos existentes se respetan.
3. En **Diseño** pintá y quitá suelos, muebles y paredes. Usá **Vaciar** para construir desde la entrada. **Deshacer** revierte trazos de la edición en curso. Podés poner muebles individuales, pintarlos o empezar con un ambiente de 5 × 3. El monitor, la notebook, la taza y el florero se pueden colocar también sobre una mesa. Cada superficie admite un accesorio. **Mover accesorio** lo separa de la mesa.
4. En **Puertas** elegí Nueva puerta, indicá el ancho y el alto y hacé clic en suelo libre. Publicá y caminá hasta la puerta para cargar el nuevo salón. Volvé por la estrella o el botón superior. Eliminar una puerta también elimina sus salones interiores tras confirmar. No se eliminan salones ocupados.
5. Hay hasta 24 salones de 6 × 4 a 40 × 24 casillas (18 × 8 por defecto). La planta baja tiene tamaño fijo. En **Diseño** podés ampliar hacia la derecha y abajo. Usá las flechas para correr todo de a una casilla. Dejá libre el borde que se recorta. La estrella se desplaza junto con los muebles y las puertas. La cámara sigue al personaje cuando el plano no entra en pantalla. En el constructor se ve completo. Cada cliente recibe el plano y los movimientos de su salón. Al cruzar conserva tres minutos el dibujo anterior. La lista de personas y los mensajes directos funcionan entre salones. Los planos publicados se guardan en `plano.json` en la carpeta del servidor. Los cambios en borrador se descartan al cerrar el constructor.

### Espacios y reservas

En **Espacios → + Nuevo**, elegí un nombre y el uso. Pintá una zona conectada sobre el piso y sus muebles. La casilla de entrada queda libre. Si activás **Reunión**, se comparte voz, chat y pantalla dentro del perímetro. En el resto se usa proximidad para voz y chat. Las zonas de reunión ajenas se atenúan un 10 %. Al entrar a una reunión se atenúa todo lo que queda afuera. La asignación identifica al responsable y no bloquea el acceso.

- **Oficina de…** identifica una zona personal. **Escritorio de…** reserva el único puesto que pintes en esa zona. Incluí la esquina superior izquierda del escritorio. Para liberar una reserva elegí **Sin asignar** y publicá el plano antes de trasladarla a otro salón.
- Solo administración puede asignar. La lista incluye perfiles que ya entraron, aunque estén desconectados. En **Mi perfil → Tu escritorio** cada persona personaliza su mesa, silla, monitor, planta, accesorio y alfombra.
- Con Supabase aplicá primero la migración `20261218195500_puestos_persistentes.sql` de `nexo-backend`. El diseño y la reserva quedan vinculados a la cuenta. Los números de escritorio antiguos no indicaban salón y requieren asignación inicial. En LAN sin cuenta las asignaciones solo duran la sesión del servidor.

Admite 20 conexiones de usuarios. Se conservan en memoria los últimos 120 mensajes entre todos los canales. Cada sesión recibe solo lo que le corresponde. Al recargar la pestaña o reconectar dentro de 15 minutos podés recuperar posición e historial si el servidor sigue encendido y el nombre está libre.

## Privacidad

El tráfico de esta versión local usa HTTP y WebSocket sin cifrado. Las invitaciones otorgan acceso a personas en la misma red y los nombres son elegidos por cada participante. Usala en una red de confianza, sin publicar puertos en el router. Evitá compartir secretos. El servidor procesa los mensajes directos. El navegador recuerda el nombre y el personaje en este dispositivo.

## Modo servidor (Linux)

Si definís `NEXO_PUBLIC_HOST`, la oficina corre como servicio detrás de un Cloudflare Tunnel con dominio propio. Escucha solo en 127.0.0.1 y acepta únicamente ese dominio por HTTPS/WSS. Venir de 127.0.0.1 no te hace anfitrión. Los archivos de ejemplo están en `deploy/`: `nexo.service` para systemd, `nexo.env.example` y `cloudflared-config.example.yml`.

| Variable | Uso |
| --- | --- |
| `NEXO_PUBLIC_HOST` | Dominio público, por ejemplo `oficina.ejemplo.com`. Activa el modo servidor. |
| `NEXO_EQUIPO_PORT` | Puerto local, 4780 por defecto. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Entrada con Google. Solo pueden pasar los correos de `usuarios_habilitados`, y `es_admin` da el constructor. Guarda perfiles, chat, actividad y salones. Las tablas y sus migraciones están en el repo `nexo-backend`. Reemplaza a la invitación y a la clave de admin. |
| `NEXO_INVITE_KEY` | Sin Supabase: invitación fija, obligatoria. Enlace: `https://<dominio>/#<clave>`. |
| `NEXO_ADMIN_KEY` | Entrar por `https://<dominio>/#admin=<clave>` da el constructor y muestra la invitación. |
| `NEXO_DATA_DIR` | Carpeta de `plano.json` (también en Windows). Por defecto, la del servidor. |
| `CF_TURN_KEY_ID`, `CF_TURN_API_TOKEN` | Opcional. TURN de Cloudflare Realtime. Las credenciales duran 24 h, se renuevan cada 12 h y solo se envían a quien ya entró. |

El modo de Windows (Iniciar.cmd, Iniciar Internet.cmd) no cambia.

### Backoffice de sprites

Con Supabase, el administrador (correo con `es_admin`) entra a `https://<dominio>/admin` con la misma cuenta de Google. Ahí sube PNG de hasta 512 KB, con lados múltiplos de 32 px y de 1 a 4 casillas por lado (los pisos son de 32 × 32), y les pone nombre, tipo (piso, pared, mueble u objeto), si se puede caminar encima y si es escritorio. También puede editarlos, activarlos o desactivarlos y borrarlos. Los activos aparecen en **Construir → Diseño → Catálogo** de los salones editables y se dibujan sobre el plano. Agregá `https://<dominio>/admin` a las Redirect URLs de Supabase.

Las imágenes se guardan en el bucket privado `sprites` y el servidor las entrega desde `/sprites/<código>.png`. Cada salón guarda dos capas opcionales con los códigos del catálogo: `tiles` (pisos) e `items` (objetos anclados en su esquina superior izquierda). Los planos anteriores no cambian. Si un elemento se desactiva o se borra, deja de dibujarse y su casilla vuelve a ser el suelo de abajo.

## Desarrollo

Se requiere Node.js 22 o superior. En una copia nueva del repositorio ejecutá `npm install`. Esta instalación local ya incluye las dependencias.

- `node server.mjs` inicia la oficina solo en esta PC.
- `node server.mjs --lan` habilita invitaciones en la red local. Podés definir la variable de entorno `NEXO_EQUIPO_PORT` para cambiar el puerto. Usá el mismo valor para detenerla.
- `node server.mjs --stop` pide el cierre de la instancia de esta carpeta.
- `Iniciar develop.cmd` (o `node develop.mjs`) levanta la oficina en http://127.0.0.1:4780 con login de Google contra el Supabase de develop, sin Cloudflare ni TURN. Necesita `.env.develop` con `SUPABASE_PROYECTO` y `SUPABASE_ACCESS_TOKEN`; las claves del proyecto las pide solo. Por dentro usa `NEXO_PUBLIC_HOST=localhost:4780`: con `localhost` o `127.0.0.1` el modo servidor funciona por http y ws.
- `node --test` comprueba el protocolo con 11 sesiones. Definí `LAN_TEST=1` para probar también la invitación con la IP local.
- `node smoke-social.cjs` comprueba dos sesiones, con dispositivos simulados y un dibujo de prueba en lugar de capturar el escritorio. Requiere Playwright y Chrome.
- `node smoke.cjs` ejecuta la prueba visual opcional con Playwright y Chrome instalados. Usa un servidor temporal en un puerto libre y guarda capturas en una carpeta temporal. Con `LAN_TEST=1` usa la invitación para dos de los participantes.
