/**
 * @file parser.js
 * 
 * Define la estructura de datos común y la lógica abstracta o genérica para el procesamiento de mensajes.
 * Su propósito es unificar la salida de los diferentes parsers específicos (Gemini, Claude, ChatGPT)
 * en un formato estándar y limpio, evitando la duplicación de código en la preparación de los datos.
 */

// Se expone en el contexto global window para que el orquestador principal (content.js)
// pueda unificar el formato de los chats sin importar el LLM de origen.
window.IAChatExporterParser = {
  
  /**
   * Normaliza los datos crudos extraídos de la interfaz del DOM en una estructura estándar.
   * Se requiere este paso intermedio para que el exportador (exporter.js) solo maneje un formato
   * único de datos, desacoplando la estructura visual del DOM del resultado final en Markdown.
   * 
   * @param {string} title - Título de la conversación.
   * @param {string} source - Origen del chat ('Gemini', 'Claude' o 'ChatGPT').
   * @param {Array<{author: string, element: HTMLElement}>} rawMessages - Lista de mensajes crudos con su autor y elemento HTML.
   * @returns {object} Objeto de conversación normalizado.
   */
  normalizeChat(title, source, rawMessages) {
    try {
      // Se obtiene la fecha actual en formato local YYYY-MM-DD para el Frontmatter YAML.
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      const formattedDate = `${year}-${month}-${day}`;

      return {
        title: title ? title.trim() : 'Conversación de ChatIA',
        date: formattedDate,
        source: source,
        messages: rawMessages.map(msg => {
          // Validamos que el autor sea uno de los admitidos para evitar errores de renderizado.
          const author = (msg.author === 'user') ? 'user' : 'ai';
          return {
            author: author,
            element: msg.element // Se conserva el nodo HTML para que el exportador traduzca su contenido a Markdown.
          };
        })
      };
    } catch (error) {
      // Manejo de errores para diagnosticar fallas de parseo en caso de elementos nulos del DOM.
      console.error('Error al normalizar la conversación:', error);
      throw error;
    }
  }
};

/**
 * Localiza el contenedor que realmente se desplaza, ya que en los chats no suele ser el documento.
 * 
 * @param {HTMLElement} element - Elemento situado dentro del chat.
 * @returns {Element} Contenedor con desplazamiento vertical.
 */
function findScrollContainer(element) {
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    const scrollable = /(auto|scroll)/.test(getComputedStyle(node).overflowY);
    if (scrollable && node.scrollHeight > node.clientHeight) return node;
  }
  return document.scrollingElement;
}

/**
 * Elimina el rótulo visible del lenguaje, porque el exportador ya lo indica en el bloque de código.
 * 
 * @param {HTMLElement} message - Copia del mensaje.
 */
function removeCodeLabels(message) {
  message.querySelectorAll('pre').forEach(pre => {
    const code = pre.querySelector('code[class*="language-"]');
    if (!code) return;
    const language = code.className.match(/language-(\S+)/)[1].toLowerCase();

    // El rótulo precede al bloque, pero puede colgar de alguno de sus contenedores.
    for (let node = pre; node && node !== message; node = node.parentElement) {
      const label = node.previousElementSibling;
      if (label) {
        if (label.textContent.trim().toLowerCase() === language) label.remove();
        return;
      }
    }
  });
}

// Tiempos comunes para recorrer chats que descargan los mensajes alejados de la zona visible.
const CHAT_SCROLL = {
  stepRatio: 0.7, // Las pantallas consecutivas se solapan para no saltarse mensajes cortos.
  pollMs: 60,
  loadTimeoutMs: 1500,
  historyTimeoutMs: 2500,
  totalTimeoutMs: 180000
};

/**
 * Recorre un chat de arriba abajo para poder copiar cada mensaje mientras está cargado.
 * 
 * @param {Element} scroller - Contenedor con desplazamiento.
 * @param {function(Element): boolean} hasPendingContent - Indica si falta cargar algo en la zona visible.
 * @param {function(): void} capture - Copia lo que esté cargado en ese momento.
 * @returns {Promise<{reachedEnd: boolean, timedOut: boolean}>} Si se llegó al final y si alguna zona no cargó.
 */
async function walkThroughChat(scroller, hasPendingContent, capture) {
  const initialScroll = scroller.scrollTop;
  const deadline = Date.now() + CHAT_SCROLL.totalTimeoutMs;
  let timedOut = false;

  try {
    // Se repite la subida mientras se inserten mensajes antiguos, que llegan de la red al alcanzar el inicio.
    do {
      scroller.scrollTo({ top: 0, behavior: 'instant' });
      timedOut = !(await waitForVisibleContent(scroller, hasPendingContent));
    } while (Date.now() < deadline && await waitForOlderMessages(scroller));
    capture();

    while (!isAtBottom(scroller) && Date.now() < deadline) {
      scroller.scrollTo({
        top: scroller.scrollTop + scroller.clientHeight * CHAT_SCROLL.stepRatio,
        behavior: 'instant'
      });
      if (!(await waitForVisibleContent(scroller, hasPendingContent))) timedOut = true;
      capture();
    }
    return { reachedEnd: isAtBottom(scroller), timedOut };
  } finally {
    // Se devuelve al usuario al punto de lectura aunque la extracción falle.
    scroller.scrollTo({ top: initialScroll, behavior: 'instant' });
  }
}

/**
 * Comprueba si, estando al inicio, la web añade mensajes anteriores.
 * 
 * @param {Element} scroller - Contenedor con desplazamiento.
 * @returns {Promise<boolean>} true si el chat ha crecido y hay que volver a subir.
 */
async function waitForOlderMessages(scroller) {
  const previousHeight = scroller.scrollHeight;
  const limit = Date.now() + CHAT_SCROLL.historyTimeoutMs;
  while (Date.now() < limit) {
    await new Promise(resolve => setTimeout(resolve, CHAT_SCROLL.pollMs));
    if (scroller.scrollTop > 0 || scroller.scrollHeight > previousHeight) return true;
  }
  return false;
}

/**
 * Espera a que se cargue la zona visible, con un límite para no bloquear la exportación.
 * 
 * @returns {Promise<boolean>} false si se agotó el tiempo de espera.
 */
async function waitForVisibleContent(scroller, hasPendingContent) {
  const limit = Date.now() + CHAT_SCROLL.loadTimeoutMs;
  do {
    await new Promise(resolve => setTimeout(resolve, CHAT_SCROLL.pollMs));
    if (!hasPendingContent(scroller)) return true;
  } while (Date.now() < limit);
  return false;
}

function isAtBottom(scroller) {
  return scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
}

function getVisibleArea(scroller) {
  const top = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
  return { top, bottom: top + scroller.clientHeight };
}

/**
 * Une los textos de un elemento con un separador, porque textContent pega los que están en nodos contiguos.
 * 
 * @param {HTMLElement} element - Elemento con los textos.
 * @param {string} separator - Texto que se coloca entre las partes.
 * @returns {string} Textos unidos.
 */
function getSeparatedText(element, separator) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const parts = [];
  while (walker.nextNode()) {
    const text = walker.currentNode.nodeValue.replace(/\s+/g, ' ').trim();
    if (/[\p{L}\p{N}]/u.test(text)) parts.push(text);
  }
  return parts.join(separator);
}

/**
 * Busca elementos que ocupan espacio en la página. Las webs de chat pueden conservar ocultas
 * conversaciones vistas antes, y sus mensajes no deben mezclarse con los del chat actual.
 * 
 * @param {Document|Element} root - Ámbito de búsqueda.
 * @param {string} selector - Selector CSS.
 * @returns {Element[]} Elementos dibujados.
 */
function getRenderedElements(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter(element => element.getClientRects().length > 0);
}
