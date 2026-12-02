# Privacy policy / Política de privacidad

*Last updated / Última actualización: 2026-12-02 (pictures from the internet / imágenes de internet)*

## English

Thunder Theme changes how Thunderbird looks and adds a conversation view. It works entirely inside Thunderbird on your computer.

- **It collects no data.** It has no servers, no analytics, no telemetry and no advertising. Its authors never receive anything from you.
- **It makes no network requests of its own unless you turn on *Pictures from the internet*** (off by default). Messages in the conversation view are shown with remote content blocked until you press *Show images*; only then does Thunderbird load those images, exactly as it would for the message itself.
- **Pictures from the internet (optional).** If you turn this setting on, the extension looks up a picture for each sender you see:
  - *Gravatar* (gravatar.com) receives the SHA-256 hash of the sender's address, never the address itself.
  - With *Gravatar and logos*, for mail from organisations it also looks up the sender's domain (for example `paypal.com`, never the address): the domain's BIMI logo record through Cloudflare's DNS service (cloudflare-dns.com), the logo file at the address that record gives, and otherwise the site icon from Google's icon service (gstatic.com). Personal mail services such as gmail.com or outlook.com are never looked up.
  - These requests carry no cookies, and like any request they reveal your IP address to those services. Pictures are kept in memory only while Thunderbird is running.
- **What it reads, and why.** To draw the conversation view it reads, inside Thunderbird, the headers and text of the messages in the thread you are viewing, and the inline images of those messages. Nothing is stored except short previews kept in memory while Thunderbird is running.
- **Unsubscribe and codes.** The *Unsubscribe* button only acts when you press it: it opens the link from the message's `List-Unsubscribe` header in your browser, or opens a pre-filled email that you decide whether to send. The extension makes no request itself. One-time codes are found inside Thunderbird and copied to the clipboard only when you press *Copy code*.
- **What it stores.** Only your Thunder Theme settings, in the extension's local storage inside your Thunderbird profile.
- **What it changes.** It marks messages as read when you expand them in a conversation (this can be turned off), stars them when you press the star, and, only when you choose so on its settings page, changes Thunderbird display preferences (window layout, cards view, rows per card, density, names only, threaded folders, message header layout, dark-mode reading).

## Español

Thunder Theme cambia el aspecto de Thunderbird y añade una vista de conversación. Funciona íntegramente dentro de Thunderbird, en tu equipo.

- **No recoge ningún dato.** No tiene servidores, analítica, telemetría ni publicidad. Sus autores nunca reciben nada tuyo.
- **No hace peticiones de red propias salvo que actives *Imágenes de internet*** (desactivado por defecto). Los mensajes de la vista de conversación se muestran con el contenido remoto bloqueado hasta que pulsas *Mostrar imágenes*; solo entonces Thunderbird carga esas imágenes, igual que haría con el propio mensaje.
- **Imágenes de internet (opcional).** Si activas este ajuste, la extensión busca una imagen para cada remitente que ves:
  - *Gravatar* (gravatar.com) recibe el hash SHA-256 de la dirección del remitente, nunca la dirección.
  - Con *Gravatar y logotipos*, en el correo de organizaciones consulta además el dominio del remitente (por ejemplo `paypal.com`, nunca la dirección): el registro de logotipo BIMI del dominio a través del servicio DNS de Cloudflare (cloudflare-dns.com), el archivo del logotipo en la dirección que indica ese registro y, si no hay, el icono del sitio del servicio de iconos de Google (gstatic.com). Nunca se consultan servicios de correo personales como gmail.com u outlook.com.
  - Estas peticiones no llevan cookies y, como cualquier petición, muestran tu dirección IP a esos servicios. Las imágenes solo se guardan en memoria mientras Thunderbird está abierto.
- **Qué lee y para qué.** Para dibujar la vista de conversación lee, dentro de Thunderbird, las cabeceras y el texto de los mensajes del hilo que estás viendo y sus imágenes incrustadas. No guarda nada salvo breves vistas previas en memoria mientras Thunderbird está abierto.
- **Darse de baja y códigos.** El botón *Darse de baja* solo actúa cuando lo pulsas: abre en tu navegador el enlace de la cabecera `List-Unsubscribe` del mensaje, o abre un correo ya rellenado que tú decides si envías. La extensión no hace ninguna petición. Los códigos de un solo uso se detectan dentro de Thunderbird y solo se copian al portapapeles cuando pulsas *Copiar código*.
- **Qué guarda.** Solo tus ajustes de Thunder Theme, en el almacenamiento local de la extensión dentro de tu perfil de Thunderbird.
- **Qué modifica.** Marca como leídos los mensajes que despliegas en una conversación (se puede desactivar), los destaca cuando pulsas la estrella y, solo cuando lo eliges en su página de ajustes, cambia preferencias de visualización de Thunderbird (distribución de la ventana, vista de tarjetas, filas por tarjeta, densidad, solo nombres, carpetas por hilos, cabecera del mensaje, lectura en modo oscuro).
