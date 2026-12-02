#!/usr/bin/env node
// Generates the project website (GitHub Pages, served from docs/):
//   docs/index.html (English) and docs/<lang>/index.html for each language,
//   plus docs/style.css, docs/icon.svg and docs/.nojekyll.
//
// Usage: node scripts/site.mjs          write the pages
//        node scripts/site.mjs --check  fail if the committed pages are stale
//
// The texts of every language live below in STRINGS. Screenshots come from
// docs/screenshots/<lang>/ when that language has them, otherwise English.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const docs = path.join(root, "docs");
const check = process.argv.includes("--check");

const REPO = "https://github.com/lcajigasm/thunder-theme";
const SITE = "https://lcajigasm.github.io/thunder-theme/";
const DOWNLOAD = `${REPO}/releases/latest/download/thunder-theme.xpi`;
const ATN = "https://addons.thunderbird.net/thunderbird/addon/thunder-theme/";
// Set to true once the add-on is public on addons.thunderbird.net: the pages
// then show a button to its listing.
const ATN_PUBLISHED = false;

const LANGS = [
  { code: "en", name: "English", dir: "" },
  { code: "es", name: "Español", dir: "es" },
  { code: "fr", name: "Français", dir: "fr" },
  { code: "de", name: "Deutsch", dir: "de" },
  { code: "it", name: "Italiano", dir: "it" },
  { code: "pt", name: "Português", dir: "pt" },
];

const SHOTS = ["1-conversation-light", "2-conversation-dark", "3-customized", "4-settings"];

const STRINGS = {
  en: {
    title: "Thunder Theme – a modern look and conversation view for Thunderbird",
    description: "Thunder Theme is a free, open-source Thunderbird extension with sender avatars, a refined message list and a Gmail-style conversation view.",
    lead: "A free, open-source Thunderbird extension that gives the mail client a calm, modern look — sender avatars, a refined message list — and a conversation view that shows the whole thread at once.",
    download: "Download for Thunderbird",
    atn: "addons.thunderbird.net",
    source: "Source code",
    requires: "Thunderbird 128 or later · macOS, Windows and Linux · free and open source (MIT)",
    shots: ["Cards view with avatars and the conversation view", "Dark mode", "Customized: purple accent, tinted sidebar, rounded avatars, unread badges", "Settings page with live previews"],
    featuresTitle: "What it does",
    features: [
      ["Message list", ["Round avatars with each sender's initials, in a colour that stays the same for every sender.", "Flat rows, hairline separators and a rounded selection in your accent colour.", "A dot for unread mail; the star and menu only appear on hover.", "Quiet thread counters and soft label chips."]],
      ["Conversation view", ["Selecting a thread opens its latest message with the rest of the conversation around it, oldest first.", "Unread messages open by themselves; the rest collapse to one line with a preview.", "Star, reply, reply all and forward on every message; quoted text hidden behind a ••• button.", "Your sent replies are included and duplicate copies are skipped."]],
      ["Helpers", ["An Unsubscribe button on newsletters, as in Gmail and Apple Mail: it opens the sender's page or writes the email for you to send.", "One-time codes spotted in a message, with a button to copy them.", "Tracking pixels stay blocked in the conversation even after Show images.", "Attachments of every message in the thread, and Expand all / Collapse all."]],
      ["Settings", ["Ready-made styles to start from: Thunder, Apple Mail, Outlook, Gmail and Compact.", "Accent colour (or your system's), font, corners, sidebar, and a graphite, black or midnight dark mode.", "Window layout and density, avatars, selection and unread styles, star colour, folder icons and counters.", "Conversation order and cards, reading size, spacing and width, and settings you can export and import."]],
    ],
    installTitle: "Install",
    install: [
      `<strong>From addons.thunderbird.net</strong> (recommended, once it is published): in Thunderbird open <em>Tools → Add-ons and Themes</em> and search for “Thunder Theme”.`,
      `<strong>From GitHub</strong>: download <a href="${DOWNLOAD}">thunder-theme.xpi</a>, then in <em>Tools → Add-ons and Themes</em> click the gear ⚙ and choose <em>Install Add-on From File…</em>. This copy updates itself from GitHub releases.`,
      "After installing, the settings page opens with a <em>Recommended Thunderbird settings</em> card: press <em>Apply</em> for the cards view, three rows per card, names only and threaded folders.",
    ],
    privacyTitle: "Privacy",
    privacy: [
      "Collects nothing: no servers, analytics, telemetry or advertising.",
      "Makes no network requests of its own unless you turn on sender pictures from the internet (off by default). Remote content in the conversation stays blocked until you press <em>Show images</em>.",
      "Reads the messages of the thread you are viewing only to show them inside Thunderbird, and stores only your settings.",
    ],
    privacyLink: "Full privacy policy",
    faqTitle: "Questions",
    faq: [
      ["Why does Thunderbird ask for full access?", "Thunderbird's theme API can only change colours. The new look and the conversation view use an Experiment API, a privileged component, which Thunderbird always announces as full access. Its code is short, readable and open source."],
      ["Does it work with dark mode and high contrast?", "Yes. It follows Thunderbird's light or dark mode, and in high-contrast mode it hands everything back to the system colours."],
      ["Does it work with Gmail labels?", `Yes. It restyles the Gmail label chips drawn by <a href="https://lcajigasm.github.io/thunder-tags/">Thunder Tags</a>.`],
      ["How do I turn something off?", "Everything is in <em>Tools → Add-ons and Themes → Thunder Theme → Options</em>. Disabling the extension restores Thunderbird's original look instantly."],
    ],
    footer: "Thunder Theme is released under the MIT License and is not affiliated with Mozilla or Mimestream. Thunderbird is a trademark of the Mozilla Foundation.",
    issues: "Questions or problems",
    langLabel: "Language",
  },
  es: {
    title: "Thunder Theme – un aspecto moderno y vista de conversación para Thunderbird",
    description: "Thunder Theme es una extensión gratuita y libre para Thunderbird con avatares, una lista de mensajes renovada y vista de conversación al estilo Gmail.",
    lead: "Una extensión gratuita y libre para Thunderbird que le da un aspecto sereno y moderno —avatares de los remitentes, una lista de mensajes renovada— y una vista de conversación que muestra el hilo completo de una vez.",
    download: "Descargar para Thunderbird",
    atn: "addons.thunderbird.net",
    source: "Código fuente",
    requires: "Thunderbird 128 o posterior · macOS, Windows y Linux · gratuita y libre (MIT)",
    shots: ["Vista de tarjetas con avatares y la vista de conversación", "Modo oscuro", "Personalizado: acento morado, barra lateral teñida, avatares redondeados e insignias", "Página de ajustes con vistas previas"],
    featuresTitle: "Qué hace",
    features: [
      ["Lista de mensajes", ["Avatares redondos con las iniciales del remitente, con un color fijo para cada uno.", "Filas planas, separadores finos y una selección redondeada de tu color de acento.", "Un punto para el correo no leído; la estrella y el menú solo aparecen al pasar el ratón.", "Contadores de hilo discretos y etiquetas suaves."]],
      ["Vista de conversación", ["Al seleccionar un hilo se abre su último mensaje con el resto de la conversación alrededor, del más antiguo al más reciente.", "Los no leídos se abren solos; el resto queda en una línea con vista previa.", "Destacar, responder, responder a todos y reenviar en cada mensaje; el texto citado, tras un botón •••.", "Incluye tus respuestas enviadas y descarta las copias duplicadas."]],
      ["Ayudas", ["Un botón para darse de baja de boletines, como en Gmail y Apple Mail: abre la página del remitente o prepara el correo para que lo envíes tú.", "Detecta los códigos de un solo uso de un mensaje y ofrece un botón para copiarlos.", "Los píxeles de seguimiento siguen bloqueados en la conversación aunque pulses Mostrar imágenes.", "Los adjuntos de cada mensaje del hilo, y Desplegar todo / Contraer todo."]],
      ["Ajustes", ["Estilos listos para empezar: Thunder, Apple Mail, Outlook, Gmail y Compacto.", "Color de acento (o el del sistema), tipo de letra, esquinas, barra lateral y modo oscuro grafito, negro o medianoche.", "Distribución y densidad de la ventana, avatares, estilos de selección y de no leído, color de la estrella, iconos y contadores de carpetas.", "Orden y tarjetas de la conversación, tamaño, interlineado y ancho de lectura, y ajustes que puedes exportar e importar."]],
    ],
    installTitle: "Instalación",
    install: [
      `<strong>Desde addons.thunderbird.net</strong> (recomendado, cuando esté publicado): en Thunderbird abre <em>Herramientas → Complementos y temas</em> y busca «Thunder Theme».`,
      `<strong>Desde GitHub</strong>: descarga <a href="${DOWNLOAD}">thunder-theme.xpi</a> y, en <em>Herramientas → Complementos y temas</em>, pulsa el engranaje ⚙ y elige <em>Instalar complemento desde archivo…</em>. Esta copia se actualiza sola desde las releases de GitHub.`,
      "Al instalarlo se abre la página de ajustes con la tarjeta <em>Ajustes de Thunderbird recomendados</em>: pulsa <em>Aplicar</em> para activar la vista de tarjetas, tres filas, solo nombres y carpetas por hilos.",
    ],
    privacyTitle: "Privacidad",
    privacy: [
      "No recoge nada: sin servidores, analítica, telemetría ni publicidad.",
      "No hace peticiones de red propias salvo que actives las imágenes de remitentes de internet (desactivado por defecto). El contenido remoto de la conversación sigue bloqueado hasta que pulsas <em>Mostrar imágenes</em>.",
      "Lee los mensajes del hilo que estás viendo solo para mostrarlos dentro de Thunderbird, y solo guarda tus ajustes.",
    ],
    privacyLink: "Política de privacidad completa",
    faqTitle: "Preguntas",
    faq: [
      ["¿Por qué Thunderbird pide acceso completo?", "La API de temas de Thunderbird solo cambia colores. El nuevo aspecto y la vista de conversación usan una API Experiment, un componente privilegiado que Thunderbird siempre anuncia como acceso completo. Su código es breve, legible y abierto."],
      ["¿Funciona con el modo oscuro y el alto contraste?", "Sí. Sigue el modo claro u oscuro de Thunderbird y, en alto contraste, devuelve todo a los colores del sistema."],
      ["¿Funciona con las etiquetas de Gmail?", `Sí. Da estilo a las etiquetas de Gmail que dibuja <a href="https://lcajigasm.github.io/thunder-tags/">Thunder Tags</a>.`],
      ["¿Cómo desactivo algo?", "Todo está en <em>Herramientas → Complementos y temas → Thunder Theme → Opciones</em>. Al desactivar la extensión, Thunderbird recupera al instante su aspecto original."],
    ],
    footer: "Thunder Theme se publica con licencia MIT y no está afiliada a Mozilla ni a Mimestream. Thunderbird es una marca de la Fundación Mozilla.",
    issues: "Dudas o problemas",
    langLabel: "Idioma",
  },
  fr: {
    title: "Thunder Theme – un look moderne et une vue conversation pour Thunderbird",
    description: "Thunder Theme est une extension Thunderbird libre et gratuite : avatars, liste de messages repensée et vue conversation façon Gmail.",
    lead: "Une extension Thunderbird libre et gratuite qui donne au client de messagerie un look sobre et moderne — avatars des expéditeurs, liste de messages repensée — et une vue conversation qui affiche tout le fil d'un coup.",
    download: "Télécharger pour Thunderbird",
    atn: "addons.thunderbird.net",
    source: "Code source",
    requires: "Thunderbird 128 ou plus récent · macOS, Windows et Linux · libre et gratuit (MIT)",
    shots: ["Vue cartes avec avatars et vue conversation", "Mode sombre", "Personnalisé : accent violet, barre latérale teintée, avatars arrondis, badges", "Page des paramètres avec aperçus en direct"],
    featuresTitle: "Fonctionnalités",
    features: [
      ["Liste des messages", ["Avatars ronds avec les initiales de l'expéditeur, dans une couleur fixe pour chacun.", "Lignes plates, séparateurs fins et sélection arrondie dans votre couleur d'accent.", "Un point pour les messages non lus ; l'étoile et le menu n'apparaissent qu'au survol.", "Compteurs de fils discrets et étiquettes douces."]],
      ["Vue conversation", ["Sélectionner un fil ouvre son dernier message, entouré du reste de la conversation, du plus ancien au plus récent.", "Les messages non lus s'ouvrent seuls ; les autres tiennent sur une ligne avec un aperçu.", "Suivre, répondre, répondre à tous et transférer sur chaque message ; le texte cité est masqué derrière un bouton •••.", "Vos réponses envoyées sont incluses et les doublons ignorés."]],
      ["Petits plus", ["Un bouton Se désabonner sur les newsletters, comme dans Gmail et Apple Mail : il ouvre la page de l'expéditeur ou prépare l'e-mail à envoyer vous-même.", "Les codes à usage unique repérés dans un message, avec un bouton pour les copier.", "Les pixels de suivi restent bloqués dans la conversation, même après Afficher les images.", "Les pièces jointes de chaque message du fil, et Tout déplier / Tout replier."]],
      ["Paramètres", ["Des styles prêts à l'emploi : Thunder, Apple Mail, Outlook, Gmail et Compact.", "Couleur d'accent (ou celle du système), police, coins, barre latérale et mode sombre graphite, noir ou nuit.", "Disposition et densité de la fenêtre, avatars, styles de sélection et de non-lu, couleur de l'étoile, icônes et compteurs des dossiers.", "Ordre et cartes de la conversation, taille, interligne et largeur de lecture, et des réglages à exporter et importer."]],
    ],
    installTitle: "Installation",
    install: [
      `<strong>Depuis addons.thunderbird.net</strong> (recommandé, une fois publié) : dans Thunderbird, ouvrez <em>Outils → Modules complémentaires et thèmes</em> et cherchez « Thunder Theme ».`,
      `<strong>Depuis GitHub</strong> : téléchargez <a href="${DOWNLOAD}">thunder-theme.xpi</a>, puis dans <em>Outils → Modules complémentaires et thèmes</em>, cliquez sur l'engrenage ⚙ et choisissez <em>Installer un module depuis un fichier…</em>. Cette copie se met à jour depuis les versions GitHub.`,
      "Après l'installation, la page des paramètres s'ouvre avec une carte <em>Réglages de Thunderbird recommandés</em> : cliquez sur <em>Appliquer</em> pour la vue cartes, trois lignes, noms seuls et dossiers en fils.",
    ],
    privacyTitle: "Confidentialité",
    privacy: [
      "Ne collecte rien : ni serveurs, ni statistiques, ni télémétrie, ni publicité.",
      "N'effectue aucune requête réseau propre. Le contenu distant de la conversation reste bloqué jusqu'à ce que vous cliquiez sur <em>Afficher les images</em>.",
      "Lit les messages du fil affiché uniquement pour les montrer dans Thunderbird, et n'enregistre que vos paramètres.",
    ],
    privacyLink: "Politique de confidentialité complète",
    faqTitle: "Questions",
    faq: [
      ["Pourquoi Thunderbird demande-t-il un accès complet ?", "L'API de thèmes de Thunderbird ne change que les couleurs. Le nouveau look et la vue conversation utilisent une API Experiment, un composant privilégié que Thunderbird présente toujours comme un accès complet. Son code est court, lisible et libre."],
      ["Fonctionne-t-il avec le mode sombre et le contraste élevé ?", "Oui. Il suit le mode clair ou sombre de Thunderbird et, en contraste élevé, rend la main aux couleurs du système."],
      ["Fonctionne-t-il avec les libellés Gmail ?", `Oui. Il habille les libellés Gmail affichés par <a href="https://lcajigasm.github.io/thunder-tags/">Thunder Tags</a>.`],
      ["Comment désactiver quelque chose ?", "Tout se trouve dans <em>Outils → Modules complémentaires et thèmes → Thunder Theme → Options</em>. Désactiver l'extension rend instantanément à Thunderbird son apparence d'origine."],
    ],
    footer: "Thunder Theme est publié sous licence MIT et n'est affilié ni à Mozilla ni à Mimestream. Thunderbird est une marque de la Fondation Mozilla.",
    issues: "Questions ou problèmes",
    langLabel: "Langue",
  },
  de: {
    title: "Thunder Theme – modernes Aussehen und Konversationsansicht für Thunderbird",
    description: "Thunder Theme ist eine kostenlose Open-Source-Erweiterung für Thunderbird mit Avataren, überarbeiteter Nachrichtenliste und Konversationsansicht wie in Gmail.",
    lead: "Eine kostenlose Open-Source-Erweiterung, die Thunderbird ein ruhiges, modernes Aussehen gibt — Absender-Avatare, eine überarbeitete Nachrichtenliste — und eine Konversationsansicht, die den ganzen Verlauf auf einmal zeigt.",
    download: "Für Thunderbird herunterladen",
    atn: "addons.thunderbird.net",
    source: "Quellcode",
    requires: "Thunderbird 128 oder neuer · macOS, Windows und Linux · kostenlos und Open Source (MIT)",
    shots: ["Kartenansicht mit Avataren und Konversationsansicht", "Dunkler Modus", "Angepasst: lila Akzent, getönte Seitenleiste, abgerundete Avatare, Zähler-Badges", "Einstellungsseite mit Live-Vorschau"],
    featuresTitle: "Funktionen",
    features: [
      ["Nachrichtenliste", ["Runde Avatare mit den Initialen des Absenders, in einer festen Farbe pro Absender.", "Flache Zeilen, feine Trennlinien und eine abgerundete Auswahl in Ihrer Akzentfarbe.", "Ein Punkt für ungelesene Nachrichten; Stern und Menü erscheinen nur beim Überfahren.", "Dezente Verlaufszähler und weiche Schlagwort-Chips."]],
      ["Konversationsansicht", ["Ein ausgewählter Verlauf öffnet seine neueste Nachricht mit dem Rest der Konversation darum, älteste zuerst.", "Ungelesene Nachrichten öffnen sich von selbst; die übrigen zeigen eine Zeile mit Vorschau.", "Markieren, Antworten, Allen antworten und Weiterleiten bei jeder Nachricht; Zitate hinter einer •••-Schaltfläche.", "Ihre gesendeten Antworten sind enthalten, doppelte Kopien werden ausgelassen."]],
      ["Helfer", ["Eine Abmelden-Schaltfläche bei Newslettern, wie in Gmail und Apple Mail: Sie öffnet die Seite des Absenders oder bereitet die E-Mail vor, die Sie selbst senden.", "Einmalcodes in einer Nachricht werden erkannt und lassen sich per Schaltfläche kopieren.", "Tracking-Pixel bleiben in der Konversation blockiert, auch nach Bilder anzeigen.", "Die Anhänge jeder Nachricht im Verlauf sowie Alle ausklappen / Alle einklappen."]],
      ["Einstellungen", ["Fertige Stile als Ausgangspunkt: Thunder, Apple Mail, Outlook, Gmail und Kompakt.", "Akzentfarbe (oder die des Systems), Schriftart, Ecken, Seitenleiste und ein dunkler Modus in Graphit, Schwarz oder Mitternacht.", "Fensteraufteilung und Dichte, Avatare, Auswahl- und Ungelesen-Stil, Sternfarbe, Ordnersymbole und Zähler.", "Reihenfolge und Karten der Konversation, Lesegröße, Zeilenabstand und -breite sowie Einstellungen zum Exportieren und Importieren."]],
    ],
    installTitle: "Installation",
    install: [
      `<strong>Über addons.thunderbird.net</strong> (empfohlen, sobald veröffentlicht): In Thunderbird <em>Extras → Add-ons und Themes</em> öffnen und nach „Thunder Theme“ suchen.`,
      `<strong>Über GitHub</strong>: <a href="${DOWNLOAD}">thunder-theme.xpi</a> herunterladen, dann in <em>Extras → Add-ons und Themes</em> auf das Zahnrad ⚙ klicken und <em>Add-on aus Datei installieren…</em> wählen. Diese Kopie aktualisiert sich über GitHub-Releases.`,
      "Nach der Installation öffnet sich die Einstellungsseite mit der Karte <em>Empfohlene Thunderbird-Einstellungen</em>: <em>Übernehmen</em> aktiviert Kartenansicht, drei Zeilen, nur Namen und Verlaufsansicht.",
    ],
    privacyTitle: "Datenschutz",
    privacy: [
      "Sammelt nichts: keine Server, keine Statistik, keine Telemetrie, keine Werbung.",
      "Stellt keine eigenen Netzwerkanfragen, außer Sie aktivieren Absenderbilder aus dem Internet (standardmäßig aus). Externe Inhalte in der Konversation bleiben blockiert, bis Sie <em>Bilder anzeigen</em> drücken.",
      "Liest die Nachrichten des angezeigten Verlaufs nur, um sie in Thunderbird darzustellen, und speichert nur Ihre Einstellungen.",
    ],
    privacyLink: "Vollständige Datenschutzerklärung",
    faqTitle: "Fragen",
    faq: [
      ["Warum verlangt Thunderbird vollen Zugriff?", "Die Theme-API von Thunderbird ändert nur Farben. Das neue Aussehen und die Konversationsansicht nutzen eine Experiment-API, eine privilegierte Komponente, die Thunderbird immer als vollen Zugriff ankündigt. Ihr Code ist kurz, lesbar und offen."],
      ["Funktioniert es mit dunklem Modus und hohem Kontrast?", "Ja. Es folgt dem hellen oder dunklen Modus von Thunderbird und übergibt bei hohem Kontrast alles an die Systemfarben."],
      ["Funktioniert es mit Gmail-Labels?", `Ja. Es gestaltet die Gmail-Labels, die <a href="https://lcajigasm.github.io/thunder-tags/">Thunder Tags</a> anzeigt.`],
      ["Wie schalte ich etwas ab?", "Alles finden Sie unter <em>Extras → Add-ons und Themes → Thunder Theme → Einstellungen</em>. Wird die Erweiterung deaktiviert, sieht Thunderbird sofort wieder wie vorher aus."],
    ],
    footer: "Thunder Theme steht unter der MIT-Lizenz und ist nicht mit Mozilla oder Mimestream verbunden. Thunderbird ist eine Marke der Mozilla Foundation.",
    issues: "Fragen oder Probleme",
    langLabel: "Sprache",
  },
  it: {
    title: "Thunder Theme – un aspetto moderno e la vista conversazione per Thunderbird",
    description: "Thunder Theme è un'estensione gratuita e open source per Thunderbird con avatar, un elenco messaggi rinnovato e una vista conversazione in stile Gmail.",
    lead: "Un'estensione gratuita e open source che dà a Thunderbird un aspetto sobrio e moderno — avatar dei mittenti, un elenco messaggi rinnovato — e una vista conversazione che mostra l'intero thread in una volta.",
    download: "Scarica per Thunderbird",
    atn: "addons.thunderbird.net",
    source: "Codice sorgente",
    requires: "Thunderbird 128 o successivo · macOS, Windows e Linux · gratuito e open source (MIT)",
    shots: ["Vista a schede con avatar e vista conversazione", "Modalità scura", "Personalizzato: accento viola, barra laterale colorata, avatar arrotondati, badge", "Pagina delle impostazioni con anteprime dal vivo"],
    featuresTitle: "Cosa fa",
    features: [
      ["Elenco messaggi", ["Avatar rotondi con le iniziali del mittente, con un colore fisso per ciascuno.", "Righe piatte, separatori sottili e una selezione arrotondata nel tuo colore d'accento.", "Un punto per i messaggi non letti; stella e menu compaiono solo al passaggio del mouse.", "Contatori dei thread discreti ed etichette morbide."]],
      ["Vista conversazione", ["Selezionando un thread si apre il suo ultimo messaggio con il resto della conversazione attorno, dal più vecchio.", "I non letti si aprono da soli; gli altri restano su una riga con anteprima.", "Speciale, rispondi, rispondi a tutti e inoltra su ogni messaggio; il testo citato è nascosto dietro un pulsante •••.", "Include le risposte inviate e scarta le copie duplicate."]],
      ["Aiuti", ["Un pulsante Annulla iscrizione sulle newsletter, come in Gmail e Apple Mail: apre la pagina del mittente o prepara l'email da inviare tu.", "I codici monouso trovati in un messaggio, con un pulsante per copiarli.", "I pixel di tracciamento restano bloccati nella conversazione anche dopo Mostra immagini.", "Gli allegati di ogni messaggio del thread, e Espandi tutto / Comprimi tutto."]],
      ["Impostazioni", ["Stili pronti da cui partire: Thunder, Apple Mail, Outlook, Gmail e Compatto.", "Colore d'accento (o quello di sistema), carattere, angoli, barra laterale e modalità scura grafite, nera o notte.", "Disposizione e densità della finestra, avatar, stili di selezione e dei non letti, colore della stella, icone e contatori delle cartelle.", "Ordine e schede della conversazione, dimensione, interlinea e larghezza di lettura, e impostazioni da esportare e importare."]],
    ],
    installTitle: "Installazione",
    install: [
      `<strong>Da addons.thunderbird.net</strong> (consigliato, una volta pubblicato): in Thunderbird apri <em>Strumenti → Componenti aggiuntivi e temi</em> e cerca “Thunder Theme”.`,
      `<strong>Da GitHub</strong>: scarica <a href="${DOWNLOAD}">thunder-theme.xpi</a>, poi in <em>Strumenti → Componenti aggiuntivi e temi</em> fai clic sull'ingranaggio ⚙ e scegli <em>Installa componente aggiuntivo da file…</em>. Questa copia si aggiorna dalle release di GitHub.`,
      "Dopo l'installazione si apre la pagina delle impostazioni con la scheda <em>Impostazioni di Thunderbird consigliate</em>: premi <em>Applica</em> per la vista a schede, tre righe, solo nomi e cartelle a thread.",
    ],
    privacyTitle: "Privacy",
    privacy: [
      "Non raccoglie nulla: niente server, statistiche, telemetria o pubblicità.",
      "Non effettua richieste di rete proprie, salvo che tu attivi le immagini dei mittenti da internet (disattivate per impostazione predefinita). Il contenuto remoto nella conversazione resta bloccato finché non premi <em>Mostra immagini</em>.",
      "Legge i messaggi del thread visualizzato solo per mostrarli in Thunderbird e salva solo le tue impostazioni.",
    ],
    privacyLink: "Informativa sulla privacy completa",
    faqTitle: "Domande",
    faq: [
      ["Perché Thunderbird chiede l'accesso completo?", "L'API dei temi di Thunderbird cambia solo i colori. Il nuovo aspetto e la vista conversazione usano un'API Experiment, un componente privilegiato che Thunderbird presenta sempre come accesso completo. Il suo codice è breve, leggibile e aperto."],
      ["Funziona con la modalità scura e il contrasto elevato?", "Sì. Segue la modalità chiara o scura di Thunderbird e, con il contrasto elevato, restituisce tutto ai colori di sistema."],
      ["Funziona con le etichette di Gmail?", `Sì. Dà stile alle etichette di Gmail mostrate da <a href="https://lcajigasm.github.io/thunder-tags/">Thunder Tags</a>.`],
      ["Come disattivo qualcosa?", "Tutto è in <em>Strumenti → Componenti aggiuntivi e temi → Thunder Theme → Opzioni</em>. Disattivando l'estensione, Thunderbird torna subito al suo aspetto originale."],
    ],
    footer: "Thunder Theme è distribuito con licenza MIT e non è affiliato a Mozilla né a Mimestream. Thunderbird è un marchio della Mozilla Foundation.",
    issues: "Domande o problemi",
    langLabel: "Lingua",
  },
  pt: {
    title: "Thunder Theme – um visual moderno e vista de conversa para o Thunderbird",
    description: "O Thunder Theme é uma extensão gratuita e de código aberto para o Thunderbird com avatares, uma lista de mensagens renovada e uma vista de conversa ao estilo do Gmail.",
    lead: "Uma extensão gratuita e de código aberto que dá ao Thunderbird um visual calmo e moderno — avatares dos remetentes, uma lista de mensagens renovada — e uma vista de conversa que mostra o tópico inteiro de uma vez.",
    download: "Transferir para o Thunderbird",
    atn: "addons.thunderbird.net",
    source: "Código-fonte",
    requires: "Thunderbird 128 ou posterior · macOS, Windows e Linux · gratuito e de código aberto (MIT)",
    shots: ["Vista de cartões com avatares e vista de conversa", "Modo escuro", "Personalizado: destaque roxo, barra lateral tingida, avatares arredondados, contadores", "Página de definições com pré-visualizações"],
    featuresTitle: "O que faz",
    features: [
      ["Lista de mensagens", ["Avatares redondos com as iniciais do remetente, numa cor fixa para cada um.", "Linhas planas, separadores finos e uma seleção arredondada na sua cor de destaque.", "Um ponto para o correio não lido; a estrela e o menu só aparecem ao passar o rato.", "Contadores de tópicos discretos e etiquetas suaves."]],
      ["Vista de conversa", ["Ao selecionar um tópico abre-se a sua mensagem mais recente com o resto da conversa à volta, da mais antiga para a mais recente.", "As não lidas abrem-se sozinhas; as restantes ficam numa linha com pré-visualização.", "Destacar, responder, responder a todos e reencaminhar em cada mensagem; o texto citado fica atrás de um botão •••.", "Inclui as suas respostas enviadas e ignora cópias duplicadas."]],
      ["Ajudas", ["Um botão para cancelar a subscrição de newsletters, como no Gmail e no Apple Mail: abre a página do remetente ou prepara o email para que o envie.", "Deteta códigos de utilização única numa mensagem e mostra um botão para os copiar.", "Os píxeis de rastreio continuam bloqueados na conversa mesmo depois de Mostrar imagens.", "Os anexos de cada mensagem do tópico, e Expandir tudo / Recolher tudo."]],
      ["Definições", ["Estilos prontos para começar: Thunder, Apple Mail, Outlook, Gmail e Compacto.", "Cor de destaque (ou a do sistema), tipo de letra, cantos, barra lateral e modo escuro grafite, preto ou meia-noite.", "Disposição e densidade da janela, avatares, estilos de seleção e de não lidas, cor da estrela, ícones e contadores das pastas.", "Ordem e cartões da conversa, tamanho, entrelinha e largura de leitura, e definições que pode exportar e importar."]],
    ],
    installTitle: "Instalação",
    install: [
      `<strong>A partir de addons.thunderbird.net</strong> (recomendado, quando estiver publicado): no Thunderbird abra <em>Ferramentas → Extras e temas</em> e procure “Thunder Theme”.`,
      `<strong>A partir do GitHub</strong>: transfira <a href="${DOWNLOAD}">thunder-theme.xpi</a> e, em <em>Ferramentas → Extras e temas</em>, clique na roda dentada ⚙ e escolha <em>Instalar extra a partir de ficheiro…</em>. Esta cópia atualiza-se a partir das versões do GitHub.`,
      "Depois de instalar, abre-se a página de definições com o cartão <em>Definições do Thunderbird recomendadas</em>: carregue em <em>Aplicar</em> para a vista de cartões, três linhas, só nomes e pastas por tópicos.",
    ],
    privacyTitle: "Privacidade",
    privacy: [
      "Não recolhe nada: sem servidores, estatísticas, telemetria nem publicidade.",
      "Não faz pedidos de rede próprios, a menos que ative as imagens de remetentes da internet (desativadas por predefinição). O conteúdo remoto da conversa continua bloqueado até carregar em <em>Mostrar imagens</em>.",
      "Lê as mensagens do tópico que está a ver apenas para as mostrar dentro do Thunderbird, e só guarda as suas definições.",
    ],
    privacyLink: "Política de privacidade completa",
    faqTitle: "Perguntas",
    faq: [
      ["Porque é que o Thunderbird pede acesso total?", "A API de temas do Thunderbird só muda cores. O novo visual e a vista de conversa usam uma API Experiment, um componente privilegiado que o Thunderbird anuncia sempre como acesso total. O seu código é curto, legível e aberto."],
      ["Funciona com o modo escuro e o alto contraste?", "Sim. Segue o modo claro ou escuro do Thunderbird e, em alto contraste, devolve tudo às cores do sistema."],
      ["Funciona com as etiquetas do Gmail?", `Sim. Dá estilo às etiquetas do Gmail mostradas pelo <a href="https://lcajigasm.github.io/thunder-tags/">Thunder Tags</a>.`],
      ["Como desativo alguma coisa?", "Está tudo em <em>Ferramentas → Extras e temas → Thunder Theme → Opções</em>. Ao desativar a extensão, o Thunderbird recupera de imediato o aspeto original."],
    ],
    footer: "O Thunder Theme é distribuído sob a licença MIT e não está afiliado à Mozilla nem ao Mimestream. Thunderbird é uma marca da Mozilla Foundation.",
    issues: "Dúvidas ou problemas",
    langLabel: "Idioma",
  },
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(lang) {
  const t = STRINGS[lang.code];
  const up = lang.dir ? "../" : "";
  const shotDir = fs.existsSync(path.join(docs, "screenshots", lang.code)) ? lang.code : "en";
  const href = (l) => `${up}${l.dir ? `${l.dir}/` : ""}`;
  const alternates = LANGS.map((l) => `    <link rel="alternate" hreflang="${l.code}" href="${SITE}${l.dir ? `${l.dir}/` : ""}" />`).join("\n");
  const nav = LANGS.map((l) => (l.code === lang.code ? `<strong aria-current="page">${l.name}</strong>` : `<a href="${href(l)}" hreflang="${l.code}" lang="${l.code}">${l.name}</a>`)).join(" · ");
  const shots = SHOTS.map((s, i) => `        <figure${i === 0 ? ' class="wide"' : ""}>
          <a href="${up}screenshots/${shotDir}/${s}.png"><img src="${up}screenshots/${shotDir}/${s}.png" alt="${esc(t.shots[i])}" width="1280" height="800" loading="${i === 0 ? "eager" : "lazy"}" /></a>
          <figcaption>${t.shots[i]}</figcaption>
        </figure>`).join("\n");
  const features = t.features.map(([h, items]) => `        <div class="card">
          <h3>${h}</h3>
          <ul>
${items.map((i) => `            <li>${i}</li>`).join("\n")}
          </ul>
        </div>`).join("\n");
  const list = (items) => items.map((i) => `        <li>${i}</li>`).join("\n");
  const faq = t.faq.map(([q, a]) => `      <details>
        <summary>${q}</summary>
        <p>${a}</p>
      </details>`).join("\n");

  return `<!doctype html>
<!-- Generated by scripts/site.mjs: edit that file, not this one. -->
<html lang="${lang.code}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(t.title)}</title>
    <meta name="description" content="${esc(t.description)}" />
    <link rel="canonical" href="${SITE}${lang.dir ? `${lang.dir}/` : ""}" />
${alternates}
    <link rel="alternate" hreflang="x-default" href="${SITE}" />
    <meta property="og:title" content="Thunder Theme" />
    <meta property="og:description" content="${esc(t.description)}" />
    <meta property="og:image" content="${SITE}screenshots/en/1-conversation-light.png" />
    <link rel="icon" href="${up}icon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="${up}style.css" />
  </head>
  <body>
    <main>
      <nav class="lang" aria-label="${t.langLabel}">${nav}</nav>
      <header class="site">
        <img src="${up}icon.svg" alt="" width="64" height="64" />
        <h1>Thunder Theme</h1>
      </header>
      <p class="lead">${t.lead}</p>

      <div class="actions">
        <a class="button" href="${DOWNLOAD}">${t.download}</a>
${ATN_PUBLISHED ? `        <a class="button secondary" href="${ATN}">${t.atn}</a>\n` : ""}        <a href="${REPO}">${t.source}</a>
      </div>
      <p class="requires">${t.requires}</p>

      <section class="gallery">
${shots}
      </section>

      <h2>${t.featuresTitle}</h2>
      <section class="cards">
${features}
      </section>

      <h2>${t.installTitle}</h2>
      <ol>
${list(t.install)}
      </ol>

      <section class="panel">
        <h2>${t.privacyTitle}</h2>
        <ul>
${list(t.privacy)}
        </ul>
        <p><a href="${REPO}/blob/main/PRIVACY.md">${t.privacyLink}</a></p>
      </section>

      <h2>${t.faqTitle}</h2>
${faq}

      <footer>
        ${t.footer}<br />
        ${t.issues}: <a href="${REPO}/issues">github.com/lcajigasm/thunder-theme/issues</a>
      </footer>
    </main>
  </body>
</html>
`;
}

const CSS = `:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --panel: #f5f6f8;
  --text: #1c1d21;
  --muted: #5d616b;
  --border: #d6d9df;
  --accent: #187df6;
  --accent-strong: #0f66d6;
  --accent-text: #ffffff;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #1b1d22;
    --panel: #262930;
    --text: #eceef2;
    --muted: #a3a8b3;
    --border: #3d414b;
    --accent: #6aaeff;
    --accent-strong: #6aaeff;
    --accent-text: #0e1d33;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
main { max-width: 980px; margin: 0 auto; padding: 24px 16px 64px; }
nav.lang { font-size: 0.9rem; color: var(--muted); text-align: end; margin-bottom: 24px; }
nav.lang strong { color: var(--text); }
header.site { display: flex; align-items: center; gap: 16px; margin-bottom: 8px; }
header.site img { width: 64px; height: 64px; flex: none; }
h1 { font-size: 2.2rem; line-height: 1.15; margin: 0; letter-spacing: -0.02em; }
h2 { font-size: 1.4rem; margin: 2.2em 0 0.6em; letter-spacing: -0.01em; }
h3 { font-size: 1.05rem; margin: 0 0 0.4em; }
p, li { text-wrap: pretty; }
a { color: var(--accent-strong); }
.lead { font-size: 1.2rem; color: var(--muted); margin: 0.6em 0 1.4em; max-width: 46em; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.button {
  display: inline-block;
  padding: 10px 18px;
  border-radius: 8px;
  background: var(--accent);
  color: var(--accent-text);
  font-weight: 600;
  text-decoration: none;
}
.button.secondary { background: transparent; color: var(--accent-strong); box-shadow: inset 0 0 0 1px var(--border); }
.button:focus-visible, a:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.requires { color: var(--muted); font-size: 0.9rem; margin: 12px 0 0; }
.gallery { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-top: 32px; }
.gallery figure { margin: 0; }
.gallery figure.wide { grid-column: 1 / -1; }
.gallery img {
  display: block; width: 100%; height: auto;
  border-radius: 10px;
  box-shadow: 0 0 0 1px var(--border), 0 8px 24px rgba(0, 0, 0, 0.08);
}
.gallery figcaption { color: var(--muted); font-size: 0.85rem; margin-top: 6px; }
.cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 16px 18px 6px; }
.card ul { padding-inline-start: 18px; margin: 0 0 10px; }
.card li { margin-bottom: 6px; font-size: 0.95rem; }
ol li { margin-bottom: 8px; }
.panel { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 4px 20px 8px; margin-top: 32px; }
.panel h2 { margin-top: 0.8em; }
details { border-bottom: 1px solid var(--border); padding: 10px 0; }
summary { cursor: pointer; font-weight: 600; }
details p { margin: 8px 0 4px; color: var(--muted); }
footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.9rem; }
@media (max-width: 760px) {
  .gallery, .cards { grid-template-columns: 1fr; }
  h1 { font-size: 1.8rem; }
}
`;

// ------------------------------------------------------------ Output

for (const code of Object.keys(STRINGS)) {
  const keys = (o) => Object.keys(o).sort().join();
  if (keys(STRINGS[code]) !== keys(STRINGS.en)) throw new Error(`site strings for ${code} differ from English`);
}

const outputs = new Map([
  [path.join(docs, "style.css"), CSS],
  [path.join(docs, "icon.svg"), fs.readFileSync(path.join(root, "icons", "icon.svg"), "utf8")],
  [path.join(docs, ".nojekyll"), ""],
]);
for (const lang of LANGS) outputs.set(path.join(docs, lang.dir, "index.html"), page(lang));

let stale = [];
for (const [file, content] of outputs) {
  if (check) {
    if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content) stale.push(path.relative(root, file));
  } else {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
}
if (stale.length) {
  console.error(`::error::website out of date (run node scripts/site.mjs): ${stale.join(", ")}`);
  process.exit(1);
}
if (!check) for (const file of outputs.keys()) console.log(path.relative(root, file));
