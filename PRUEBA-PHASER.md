# Nexo Equipo · Prueba local de Phaser 4

**[Abrir la oficina en esta PC](http://127.0.0.1:4794/)** · La prueba usa perfiles ficticios. No requiere Supabase, Google, TURN ni un túnel. El servidor solo escucha en la interfaz local. La casilla de miembro simula un rol, sin autenticar a una persona.

## Recorrido en cinco minutos

1. Entrá como Ana dejando **Probar como miembro** sin marcar. Abrí otra ventana con la misma URL, marcá la casilla y entrá como Flor. Usá nombres diferentes. El perfil se recupera con el mismo navegador, nombre y casilla. En incógnito la clave se pierde al cerrar la sesión privada.
2. Desde planta baja, tocá **Taller**. Usá **Construir → Construcción → Espacios**. Elegí Menta, poné un nombre, elegí **Oficina personal**, asigná a Flor y publicá. Los micrófonos, las pantallas y los cierres de sala de ese salón deben estar desactivados al publicar.
3. Como Flor, en el Taller entrá en **Mi perfil → Decorar mi espacio**. Vaciá la zona, colocá un escritorio largo, agregá dos monitores en distintas casillas del escritorio y guardá. Recargá con F5 y volvé a entrar. El engranaje del administrador permite cambiar el rol y sus excepciones sin desplegar.
4. En el Taller elegí **Estudio libre**. Tiene 30 × 14 casillas, dos reuniones contiguas y puertas a **Reunión chica** (8 × 6) y **Gran salón** (40 × 24). Al construir se ve el plano completo. Al caminar te sigue la cámara. Probá pintar pisos, desplazar contenido y crear otra sala en **Espacios → Puertas y conexiones**.
5. Probá el chat y la voz en el pasillo y dentro de las zonas. Compartí una ventana de prueba dentro de una reunión y salí. Usá auriculares si abrís varios perfiles. Las áreas fuera de la conversación se atenúan un 10 %. Para un privado abrí **Equipo**.
6. En el Taller elegí **Circuito GP**. Pulsá **Subir al auto** para acercarte a la bandera y volvé a pulsar al llegar. W/S aceleran y retroceden, A/D giran. Pasá los controles en orden. Bajá del auto y usá la salida para volver. Quien camina en la pista es espectador.

## Ejecución y datos

- Windows con Node 22.12+ o 24. **Iniciar Phaser.cmd** instala las dependencias si faltan, compila y deja el servidor en primer plano. También podés usar `npm ci` seguido de `npm run preview`. Para detener ese proceso usá Ctrl+C en su consola. No abras dos procesos sobre el mismo puerto.
- Se guarda en `.preview/oficina.json`, ignorado por Git. Para empezar de nuevo preservá una copia y renombrá ese archivo con el servidor detenido. El plano inicial se crea solo cuando no hay un mundo guardado. Las posiciones y el chat de prueba pueden perderse al reiniciar. La asignación, el mobiliario, los permisos y la bufanda sobreviven.
- **La planta baja es fija.** En el Taller los objetos antiguos se convierten al seleccionarlos y se guardan al publicar. La adaptación de los accesorios es aproximada. El estilo de cuenta se conserva. Si una reserva no se puede asociar de forma segura, la edición del salón queda restringida hasta revisar la copia.
- Los cambios simultáneos se detectan por revisión. Si alguien publica primero, revisá tu borrador antes de elegir **Recargar plano**, que lo descarta. Una reconexión intenta recuperar el borrador en memoria. F5 conserva lo publicado.
- El catálogo remoto en `/admin` requiere una cuenta de administrador en Supabase. La prueba usa piezas incorporadas. Las herramientas de permisos están dentro de la oficina.

## Verificación reproducible

Con Chrome instalado, desde la app ejecutá `npm ci`, `npm run build`, `npm test` y `npm run test:browser`. En Windows se puede habilitar el caso de invitación LAN con `$env:LAN_TEST='1'` antes de las pruebas de Node. Las pruebas de navegador usan puertos efímeros y archivos temporales. Desde nexo-backend ejecutá `npm ci` y `npm test` para probar SQL con PGlite.

## Antes de integrar

Verificar la copia de develop con Google, dos equipos y una red que requiera TURN. Comparar rendimiento con la referencia y revisar los diseños heredados. El actualizador deberá producir y conservar `dist/assets` antes de activar el servicio. Una compilación necesita dependencias de desarrollo. Mantener la última compilación junto a su revisión de esquema. Tras escribir el formato nuevo, evitar volver a un servidor antiguo que ignore permisos o asignaciones. Congelar ediciones y preservar los datos recientes ante un problema.
