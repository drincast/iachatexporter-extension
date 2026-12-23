/**
 * @file chatgpt.js
 *
 * Implementa los selectores DOM específicos y la lógica de extracción para la interfaz de ChatGPT.
 * Se requiere un aislamiento completo de los selectores de ChatGPT para facilitar su mantenimiento preventivo
 * e iterar rápidamente cuando OpenAI actualice la estructura de clases y nodos de su aplicación.
 */

// Se usan atributos data-* porque las clases CSS de ChatGPT se generan al compilar y cambian con frecuencia.
const CHATGPT_SELECTORS = {
  turn: '[data-virtualized-turn]',
  unit: '[data-content-search-unit-key]',
  userWrapper: '[data-transcript-key]',
  interfaceOnly: '[data-markdown-copy="exclude"], [data-d-component="favicon"], [data-conversation-role]',
  legacyMessage: '[data-message-author-role]'
};

// Se registra en el objeto global window para que content.js pueda invocarlo de forma dinámica.
window.IAChatExporterChatGPTParser = {

  /**
   * Extrae la conversación completa y el título del DOM de ChatGPT.
   * Es asíncrono porque ChatGPT descarga los turnos alejados de la zona visible y hay que recorrer el chat.
   *
   * @returns {Promise<object>} Título, lista de mensajes y aviso opcional si pueden faltar mensajes.
   */
  async parseChat() {
    try {
      const { turns, complete } = await collectChatGPTTurns();
      const messages = turns.length > 0 ? turns.flatMap(buildChatGPTMessages) : getLegacyChatGPTMessages();

      return {
        title: getChatGPTTitle() || 'Conversación de ChatGPT',
        messages: messages,
        warning: complete ? '' : 'Exportación posiblemente incompleta: alguna parte del chat no terminó de cargar.'
      };
    } catch (error) {
      // Se utiliza try-catch para evitar que un cambio en la interfaz de ChatGPT
      // rompa la extensión por completo, permitiendo capturar el error detallado.
      console.error('Error al extraer el DOM de ChatGPT:', error);
      throw new Error('No se pudo leer la estructura del chat de ChatGPT. La interfaz de OpenAI puede haber cambiado.');
    }
  }
};

/**
 * Obtiene el título desde el sidebar o, si no está disponible, desde la pestaña del navegador.
 *
 * @returns {string} Título de la conversación o cadena vacía.
 */
function getChatGPTTitle() {
  const activeItem = document.querySelector('nav a[aria-current="page"], nav li[class*="active"] a, nav a[data-active]');
  const sidebarTitle = activeItem ? activeItem.textContent.trim() : '';

  return sidebarTitle || document.title
    .replace('ChatGPT - ', '')
    .replace(' - ChatGPT', '')
    .replace(/^ChatGPT$/, '')
    .trim();
}

/**
 * Recorre el chat y copia cada turno mientras está cargado.
 *
 * @returns {Promise<{turns: HTMLElement[], complete: boolean}>} Copias en orden cronológico.
 */
async function collectChatGPTTurns() {
  const scroller = findActiveChatGPTTranscript();
  if (!scroller) return { turns: [], complete: true };

  // El orden de inserción es el cronológico porque el recorrido va siempre de arriba abajo.
  const collected = new Map();
  const { reachedEnd, timedOut } = await walkThroughChat(
    scroller,
    isChatGPTAreaEmpty,
    () => captureChatGPTTurns(scroller, collected)
  );
  return { turns: Array.from(collected.values()), complete: reachedEnd && !timedOut };
}

/**
 * Localiza la conversación que el usuario tiene delante. ChatGPT puede conservar oculta en la página la
 * que se vio antes, y sin este filtro se mezclarían mensajes de chats distintos.
 *
 * @returns {Element|null} Contenedor con desplazamiento del chat activo o null si no hay turnos.
 */
function findActiveChatGPTTranscript() {
  const scrollers = Array.from(new Set(getRenderedElements(document, CHATGPT_SELECTORS.turn).map(findScrollContainer)));

  // Se descartan los contenedores que engloban a otro: recorrer uno de esos no cargaría los mensajes.
  const candidates = scrollers.filter(scroller =>
    !scrollers.some(other => other !== scroller && scroller.contains(other)) &&
    scroller.getAttribute('data-transcript-hidden') !== 'true' &&
    !scroller.closest('[aria-hidden="true"], [inert]') &&
    getComputedStyle(scroller).visibility !== 'hidden'
  );
  if (candidates.length < 2) return candidates[0] || null;

  // Si varias siguen pareciendo visibles, la activa es la que está encima en el centro de su zona.
  const isOnTop = scroller => {
    const box = scroller.getBoundingClientRect();
    const topElement = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return Boolean(topElement) && scroller.contains(topElement);
  };
  return candidates.find(isOnTop) || candidates[candidates.length - 1];
}

/**
 * Detecta si la zona visible está en blanco, señal de que ChatGPT aún no ha repuesto los turnos.
 *
 * @param {Element} scroller - Contenedor con desplazamiento.
 * @returns {boolean} true si no hay ningún turno con contenido a la vista.
 */
function isChatGPTAreaEmpty(scroller) {
  const { top, bottom } = getVisibleArea(scroller);
  return !getRenderedElements(scroller, CHATGPT_SELECTORS.turn).some(turn => {
    const box = turn.getBoundingClientRect();
    return box.bottom > top && box.top < bottom && turn.querySelector(CHATGPT_SELECTORS.unit);
  });
}

function captureChatGPTTurns(scroller, collected) {
  getRenderedElements(scroller, CHATGPT_SELECTORS.turn).forEach(turn => {
    if (!turn.querySelector(CHATGPT_SELECTORS.unit)) return;
    const keyNode = turn.querySelector('[data-turn-key]');
    const key = keyNode ? keyNode.getAttribute('data-turn-key') : turn.getAttribute('data-virtualized-turn');
    const saved = collected.get(key);
    // Un turno puede capturarse a medio cargar: se conserva la versión más completa.
    if (!saved || turn.textContent.length > saved.textContent.length) {
      collected.set(key, turn.cloneNode(true));
    }
  });
}

/**
 * Convierte un turno en mensajes del modelo común. Las partes seguidas del mismo autor se unen,
 * porque ChatGPT puede dividir una sola respuesta en varias.
 *
 * @param {HTMLElement} turn - Copia del turno.
 * @returns {Array<{author: string, element: HTMLElement}>} Mensajes del turno.
 */
function buildChatGPTMessages(turn) {
  const messages = [];
  turn.querySelectorAll(CHATGPT_SELECTORS.unit).forEach(unit => {
    const isUser = unit.getAttribute('data-content-search-unit-key').endsWith(':user');
    const author = isUser ? 'user' : 'ai';
    // En los mensajes del usuario se toma el contenedor externo para incluir los adjuntos.
    const content = (isUser && unit.closest(CHATGPT_SELECTORS.userWrapper)) || unit;
    const last = messages[messages.length - 1];

    if (last && last.author === author) {
      if (!last.element.contains(content)) last.element.appendChild(content);
    } else {
      const element = document.createElement('div');
      element.appendChild(content);
      messages.push({ author, element });
    }
  });

  messages.forEach(message => normalizeChatGPTContent(message.element));
  return messages;
}

/**
 * Traduce los componentes propios de ChatGPT a HTML corriente, que es lo que entiende el exportador.
 *
 * @param {HTMLElement} content - Copia del contenido del mensaje.
 */
function normalizeChatGPTContent(content) {
  content.querySelectorAll(CHATGPT_SELECTORS.interfaceOnly).forEach(node => node.remove());
  wrapChatGPTCodeBlocks(content);
  removeCodeLabels(content);

  content.querySelectorAll('[data-d-component="divider"]').forEach(node => {
    node.replaceWith(document.createElement('hr'));
  });

  // Las citas muestran solo el nombre de la fuente; sin marcarlas se confundirían con el texto.
  content.querySelectorAll('[data-d-component="popover-trigger"][role="button"]').forEach(node => {
    if (node.querySelector('a[href]')) return;
    const name = getSeparatedText(node, ' ');
    const previousText = node.previousSibling ? node.previousSibling.textContent : '';
    const space = /\s$/.test(previousText) ? '' : ' ';
    node.replaceWith(name ? `${space}(Fuente: ${name})` : '');
  });

  content.querySelectorAll('[data-d-component="radio"]').forEach(node => {
    const checked = node.querySelector('[data-state="checked"]');
    const item = document.createElement('li');
    item.textContent = `[${checked ? 'x' : ' '}] ${getSeparatedText(node, ' ')}`;
    node.replaceWith(item);
  });

  // Las miniaturas de las tarjetas no llevan descripción propia, sino en la tarjeta que las contiene.
  content.querySelectorAll('button [role="img"] img:not([alt]), button [role="img"] img[alt=""]').forEach(node => {
    const card = node.closest('[role="img"]');
    const button = node.closest('button');
    const label = card.getAttribute('aria-label') || button.getAttribute('aria-label') || '';
    node.setAttribute('alt', [label, getSeparatedText(card, ' ')].filter(Boolean).join(' · '));
    const paragraph = document.createElement('p');
    button.replaceWith(paragraph);
    paragraph.appendChild(node);
  });

  // Las imágenes sueltas también necesitan su propio párrafo para no pegarse al texto del mensaje.
  content.querySelectorAll('img').forEach(node => {
    if (node.closest('p, li, td, th')) return;
    const paragraph = document.createElement('p');
    node.replaceWith(paragraph);
    paragraph.appendChild(node);
  });

  // Las etiquetas sueltas van en su propio párrafo para que no se peguen al texto vecino.
  content.querySelectorAll('[data-d-component="badge"]').forEach(node => {
    if (node.closest('p, li, td, th, h1, h2, h3, h4, h5, h6')) return;
    const paragraph = document.createElement('p');
    paragraph.append(...node.childNodes);
    node.replaceWith(paragraph);
  });
}

/**
 * Convierte el código a las etiquetas que entiende el exportador, porque ChatGPT marca el código
 * en línea con un atributo propio y algunos bloques no usan <pre>.
 *
 * @param {HTMLElement} content - Copia del contenido del mensaje.
 */
function wrapChatGPTCodeBlocks(content) {
  content.querySelectorAll('[data-markdown-copy="inline-code"]').forEach(node => {
    const code = document.createElement('code');
    code.textContent = node.textContent;
    node.replaceWith(code);
  });

  // El lenguaje está en el contenedor, y el exportador lo busca en la clase del código.
  content.querySelectorAll('[data-code-block][data-language] code').forEach(code => {
    code.classList.add(`language-${code.closest('[data-language]').getAttribute('data-language')}`);
  });

  content.querySelectorAll('code').forEach(code => {
    if (code.closest('pre')) return;
    const isMultiline = code.textContent.trim().includes('\n');
    const isInsideText = code.closest('p, li, td, th, h1, h2, h3, h4, h5, h6');
    if (!isMultiline && isInsideText) return;
    const pre = document.createElement('pre');
    code.replaceWith(pre);
    pre.appendChild(code);
  });
}

/**
 * Lee la estructura anterior de ChatGPT, por si OpenAI aún la sirve a algunas cuentas.
 *
 * @returns {Array<{author: string, element: HTMLElement}>} Mensajes encontrados.
 */
function getLegacyChatGPTMessages() {
  return Array.from(document.querySelectorAll(CHATGPT_SELECTORS.legacyMessage))
    .filter(element => /^(user|assistant)$/.test(element.getAttribute('data-message-author-role')))
    .map(element => ({
      author: element.getAttribute('data-message-author-role') === 'user' ? 'user' : 'ai',
      element: element.querySelector('.markdown, .prose, .whitespace-pre-wrap') || element
    }));
}
