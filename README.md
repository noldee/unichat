# UniChat

Mensajería en tiempo real con React, TypeScript, Vite y React Router. Firebase Authentication identifica a los usuarios y Stream almacena las conversaciones, controla el acceso y proporciona la interfaz de mensajería. Zustand coordina la sesión y las preferencias de interfaz. Tailwind CSS complementa los estilos oficiales de Stream. Cloudinary, GIPHY y Stream Video se configuran por separado.

## Desarrollo local

Requiere Node.js 24 y pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Completa `.env.local` antes de iniciar sesión. Vite sirve el frontend y ejecuta localmente las mismas funciones `/api/session`, `/api/avatar` y `/api/call` que se despliegan en Vercel. `pnpm preview` sirve el build local con esas funciones. Un cambio en una variable `VITE_*` requiere recompilar el frontend de producción.

### Firebase Authentication

1. Crea o selecciona el proyecto de Firebase y registra una aplicación web.
2. Habilita Google en **Authentication → Sign-in method**.
3. Autoriza los dominios de acceso en **Authentication → Settings → Authorized domains**. Incluye `localhost` para desarrollo y los dominios de Vercel que usen el acceso con Google.
4. Copia la configuración web en `VITE_FIREBASE_*`. Configura `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` y `FIREBASE_PRIVATE_KEY` a partir de una cuenta de servicio del mismo proyecto. Para la clave privada puedes usar un valor PEM entre comillas o representar los saltos de línea como `\n`.

La sesión se conserva en el navegador. La función `/api/session` valida el token de Firebase, incluidas su revocación y la cuenta deshabilitada, y acepta sesiones del proveedor Google. Usa el UID verificado como ID de Stream, sincroniza el nombre, importa la foto de Google para perfiles sin imagen y emite un token de Stream con una hora de vigencia. El cliente obtiene otro token mediante el mismo endpoint cuando Stream lo necesita.

### Stream Chat

Configura `STREAM_API_KEY` y `VITE_STREAM_API_KEY` con la misma clave pública, y `STREAM_API_SECRET` solo en el servidor. Mantén habilitada la verificación de tokens y las comprobaciones de permisos en el Dashboard. En ambos tipos de canal habilita los indicadores de escritura, las confirmaciones de lectura, búsqueda, respuestas en hilo, citas, reacciones y subida de adjuntos.

| Tipo | Uso | Permisos de canal |
| --- | --- | --- |
| `messaging` | Conversaciones privadas con ID derivado de los dos miembros | Lectura y envío limitados a miembros. Retira el permiso `update-channel-members-owner` del rol global `user` y restringe `update-channel-members` a administradores de la app. |
| `team` | Grupos con un ID propio | Lectura y envío limitados a miembros. Otorga `update-channel-members-owner` a `user` para que el creador gestione su grupo, y `update-channel-members` a `channel_moderator` para los moderadores asignados. |

Permite a `user` buscar usuarios y crear canales de estos tipos. En ambos, limita la edición y eliminación de mensajes para usuarios normales a mensajes propios. Evita los permisos globales de lectura, incorporación o administración que puedan ampliar estos permisos. Las capacidades de Stream determinan las acciones visibles en la interfaz. La configuración de canales y permisos reside en Stream, por lo que conviene verificarla con cuentas de prueba antes de publicar.

Los usuarios aparecen en las búsquedas una vez que se han conectado a UniChat. Busca a una persona por su nombre o abre una conversación existente. El panel de información permite consultar perfiles, participantes, archivos y contenido multimedia. Para probar mensajes entre usuarios, usa dos perfiles de navegador con cuentas distintas.

### Notas de voz y sonidos

Las notas de voz usan el grabador, la vista previa y la subida nativa de Stream Chat en conversaciones e hilos. Habilita la subida de adjuntos en los tipos de canal. El micrófono necesita permiso y un contexto seguro (HTTPS o `localhost`). Las notas nuevas usan MP3 (`.mp3`, `audio/mpeg`) o M4A (`.m4a`, `audio/mp4`) según el navegador. Si configuraste una lista de formatos permitidos en los ajustes de subida de archivos de Stream Chat, incluye ambas extensiones y tipos MIME. Una nota seleccionada se adjunta al borrador y se envía con **Enviar**.

`src/assets/notification.mp3` se reproduce al recibir un mensaje de otro usuario, salvo si es silencioso o su conversación está silenciada. `src/assets/llamada.mp3` se repite mientras Stream informa que la llamada está sonando. El botón de sonido de la barra lateral guarda la preferencia. Los navegadores pueden bloquear el audio hasta el primer clic y mientras la página está suspendida.

### Stream Video (opcional)

1. Habilita **Stream Video** en la misma aplicación de Stream. Crea un tipo de llamada privado, por ejemplo `unichat_private`, y pon su nombre exacto en `STREAM_VIDEO_CALL_TYPE`. Activa el envío de audio y video en ese tipo.
2. En los permisos del tipo, concede `read-call`, `join-call`, `send-audio` y `send-video` al rol `call_member`. Quita de los roles generales `user`, `guest` y `anonymous` los permisos de crear, leer, unirse, administrar miembros o modificar llamadas. Mantén el rol de administrador de Stream para las operaciones del servidor. Activa la validación de tokens. Consulta [los tipos de llamada de Stream](https://getstream.io/video/docs/react/guides/configuring-call-types/).
3. Guarda el tipo en el Dashboard antes de configurarlo en `.env.local`. La variable identifica un tipo que ya existe en Stream. Reinicia el servidor local o despliega de nuevo. Desde dos navegadores, prueba aceptar, rechazar y cancelar una llamada. Prueba también dejar una sin respuesta y comprueba el corte a los 30 segundos.

`/api/call` verifica la sesión, la membresía en el chat y los permisos del tipo antes de crear la llamada. Admite hasta 25 miembros activos en chats privados y grupos. Stream gestiona la señalización, los estados de llamada y el transporte de audio y video. Cada intento usa un ID de llamada nuevo y el tipo tiene ciclo de vida de un solo uso. El tono termina al aceptar, rechazar, cancelar o agotar los 30 segundos de espera. La cámara inicia apagada y se activa con el botón de cámara al conectar una videollamada. Una vez conectada, el panel indica los participantes y el tiempo transcurrido.

Para revisar los permisos del tipo que tienes en `.env.local`, ejecuta `pnpm video:permissions`. El comando muestra qué permisos y ajustes faltan. Si el tipo es personalizado y quieres aplicar esos cambios, ejecuta `pnpm video:permissions --apply`. Modifica los permisos necesarios y fija los ajustes de cámara, ciclo de vida y timbrado del tipo configurado. Después vuelve a consultar el tipo para verificar el resultado. Ambas operaciones usan las claves de servidor sin imprimirlas.

### GIPHY (opcional)

Crea una clave web en [GIPHY Developers](https://developers.giphy.com/dashboard/) y guárdala como `VITE_GIPHY_API_KEY`. Esta clave es pública. El navegador consulta la API oficial directamente con clasificación PG, muestra su marca de atribución y adjunta el GIF al borrador del chat o hilo. UniChat pasa el término de búsqueda a GIPHY sin enviar datos de sesión de Firebase.

### Cloudinary (opcional)

Crea un **upload preset firmado** para imágenes y configura el nombre del cloud, la API key, el API secret y el nombre del preset en `.env.example`. El perfil ofrece la opción de subir una foto cuando la integración está configurada.

`/api/avatar` acepta imágenes JPG, PNG y WebP de hasta 2 MB. Verifica la sesión, limita el cuerpo de la solicitud y firma la subida a través del SDK de Cloudinary en el servidor. Guarda la imagen en un identificador asociado al UID y publica en Stream una URL de entrega versionada con recorte automático a 192 × 192, formato y calidad adaptativos. Las fotos nuevas aparecen en **Media Library → Folders → unichat → avatars** tras la primera subida firmada. En cuentas con carpetas dinámicas, el servidor asigna explícitamente `asset_folder`. Si tu cuenta usa carpetas fijas, configura `CLOUDINARY_FOLDER_MODE=fixed`. Los archivos enviados en mensajes usan Stream.

### Seguridad del navegador

El historial usa el renderizado seguro de Stream con HTML sin procesar deshabilitado. Vercel aplica una política CSP, protege contra el enmarcado y limita el acceso a cámara y micrófono al mismo origen. El frontend evita registrar respuestas de autenticación y no publica correos en la interfaz ni en los perfiles de Stream. Una persona con acceso al navegador puede inspeccionar su propia sesión. La protección depende de la sesión, los permisos y la validación en el servidor.

## Verificación y despliegue

```sh
pnpm typecheck
pnpm lint
pnpm build
```

1. Importa el repositorio en Vercel, selecciona Vite y configura Node.js 24. Activa Corepack con la variable `ENABLE_EXPERIMENTAL_COREPACK=1` para que Vercel use la versión de pnpm de `packageManager`. El build ejecuta `pnpm build` y publica `dist/`.
2. Carga las variables de `.env.example` en **Settings → Environment Variables** para los entornos que correspondan. Solo las variables `VITE_*` se incluyen en el build público. Guarda los secretos de Firebase Admin, Stream y Cloudinary como variables de servidor.
3. Despliega la rama deseada, añade el dominio resultante a Firebase y prueba el inicio de sesión y la recarga de `/chats`. La reescritura de Vercel para esta ruta conserva las funciones bajo `/api`.
4. Comprueba con dos cuentas la presencia, los no leídos, las confirmaciones de lectura y el intercambio de mensajes y adjuntos. Crea un grupo, añade y quita participantes con la cuenta creadora y verifica que un usuario ajeno no pueda leerlo. Si habilitaste Cloudinary, cambia la foto y comprueba que se conserva al volver a iniciar sesión.

## Referencias

- [Stream Chat React 15.1.0 y ejemplo oficial](https://github.com/GetStream/stream-chat-react/tree/v15.1.0/examples/vite)
- [SDK JavaScript de Stream y sus permisos de canal](https://getstream.io/chat/docs/javascript/chat-permission-policies/)
- [SDK de servidor de Stream](https://github.com/GetStream/stream-node)
- [Verificación de ID tokens de Firebase](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
- [Firmas de Cloudinary](https://cloudinary.com/documentation/authentication_signatures)
- [Runtime Node.js de Vercel](https://vercel.com/docs/functions/runtimes/node-js)
