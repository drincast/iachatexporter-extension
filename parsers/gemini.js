/**
 * @file gemini.js
 * 
 * Implementa los selectores DOM específicos y la lógica de extracción para la interfaz de Gemini.
 * Se separa en un módulo independiente para que los cambios frecuentes en el diseño del sitio de Gemini
 * no afecten la lógica de control principal ni a los parsers de otras plataformas de IA.
 */

const GEMINI_SELECTORS = {
  message: 'user-query, model-response',
  userText: '.query-text',
  userLine: '.query-text-line[aria-hidden]',
  userFiles: '.file-preview-container',
  response: '.response-content',
  codeBlock: 'model-response code-block',
  // Incluye los rótulos para lectores de pantalla, el razonamiento y la cabecera de los bloques de código.
  interfaceOnly: '.cdk-visually-hidden, thinking-overlay, model-thoughts, .response-footer, .code-block-decoration, mat-icon'
};

const GEMINI_HISTORY = { pollMs: 100, loadTimeoutMs: 2000, totalTimeoutMs: 120000 };

// Se registra en el objeto global window para que content.js pueda invocarlo de forma dinámica.
window.IAChatExporterGeminiParser = {
  
  /**
   * Extrae la conversación y el título directamente del DOM de Gemini.
   * Se requiere manejar selectores dinámicos del DOM del cliente y capturar errores por cambios de UI.
   * 
   * @returns {Promise<object>} Objeto con el título y la lista de mensajes extraídos.
   */
  async parseChat() {
    try {
      await loadGeminiHistory();
      const missingBlocks = Array.from(document.querySelectorAll(GEMINI_SELECTORS.codeBlock))
        .filter(block => !block.querySelector('pre')).length;

      // 1. Extracción del título de la conversación.
      // Se intenta leer desde la conversación seleccionada en el sidebar.
      let title = '';
      const sidebarActiveTitle = document.querySelector('a[data-test-id="conversation"].selected .conversation-title');
      if (sidebarActiveTitle) {
        title = sidebarActiveTitle.textContent.trim();
      }

      // Si no está disponible el sidebar, se busca en la barra superior.
      if (!title) {
        const topbarTitle = document.querySelector('conversation-actions .conversation-title');
        if (topbarTitle) {
          title = topbarTitle.textContent.trim();
        }
      }

      // Como último recurso, se limpia el título de la página del navegador.
      if (!title) {
        title = document.title
          .replace('Gemini - ', '')
          .replace(/ - (Google )?Gemini$/, '')
          .trim();
      }

      // 2. Extracción de mensajes en orden secuencial del chat.
      // Gemini utiliza etiquetas personalizadas <user-query> y <model-response> en el DOM.
      const messageElements = document.querySelectorAll(GEMINI_SELECTORS.message);
      const messages = [];

      messageElements.forEach((element) => {
        const isUser = element.tagName.toLowerCase() === 'user-query';
        messages.push({
          author: isUser ? 'user' : 'ai',
          element: isUser ? buildGeminiQuery(element) : buildGeminiResponse(element)
        });
      });

      return {
        title: title || 'Conversación de Gemini',
        messages: messages,
        warning: missingBlocks > 0 ? `Exportación incompleta: no se pudieron leer ${missingBlocks} bloque(s) de código.` : ''
      };
    } catch (error) {
      // Se utiliza try-catch para evitar que un cambio en la interfaz de Gemini
      // rompa la extensión por completo, permitiendo capturar el error detallado.
      console.error('Error al extraer el DOM de Gemini:', error);
      throw new Error('No se pudo leer la estructura del chat de Gemini. La interfaz de Google puede haber cambiado.');
    }
  }
};

/**
 * Sube al inicio del chat mientras aparezcan mensajes anteriores, porque Gemini solo carga los más
 * recientes al abrir una conversación larga. Al terminar vuelve al punto de lectura.
 */
async function loadGeminiHistory() {
  const firstMessage = document.querySelector(GEMINI_SELECTORS.message);
  if (!firstMessage) return;

  const scroller = findScrollContainer(firstMessage);
  const distanceToEnd = scroller.scrollHeight - scroller.scrollTop;
  const deadline = Date.now() + GEMINI_HISTORY.totalTimeoutMs;

  try {
    let hasMore = true;
    while (hasMore && Date.now() < deadline) {
      const previousCount = document.querySelectorAll(GEMINI_SELECTORS.message).length;
      scroller.scrollTo({ top: 0, behavior: 'instant' });
      hasMore = await waitForMoreGeminiMessages(previousCount);
    }
  } finally {
    // Se mide desde el final porque los mensajes añadidos arriba desplazan el contenido.
    scroller.scrollTo({ top: scroller.scrollHeight - distanceToEnd, behavior: 'instant' });
  }
}

async function waitForMoreGeminiMessages(previousCount) {
  const limit = Date.now() + GEMINI_HISTORY.loadTimeoutMs;
  while (Date.now() < limit) {
    await new Promise(resolve => setTimeout(resolve, GEMINI_HISTORY.pollMs));
    if (document.querySelectorAll(GEMINI_SELECTORS.message).length > previousCount) return true;
  }
  return false;
}

/**
 * Copia un nodo sin los elementos de interfaz, para no modificar la página del usuario.
 * 
 * @param {HTMLElement} node - Nodo original.
 * @returns {HTMLElement} Copia limpia.
 */
function cloneGeminiContent(node) {
  const clone = node.cloneNode(true);
  simplifyGeminiCode(clone);
  clone.querySelectorAll(GEMINI_SELECTORS.interfaceOnly).forEach(child => child.remove());
  return clone;
}

/**
 * Reduce cada bloque a su código. Gemini muestra YAML y JSON en un visor de árbol y deja el texto
 * original en un <pre> oculto, que el exportador descartaría.
 * 
 * @param {HTMLElement} content - Copia del mensaje.
 */
function simplifyGeminiCode(content) {
  content.querySelectorAll('code-block').forEach(block => {
    const source = block.querySelector('pre');
    if (!source) return;
    const sourceCode = source.querySelector('code');
    const pre = document.createElement('pre');
    const code = document.createElement('code');
    const label = block.querySelector('.type-label');
    if (sourceCode && /language-/.test(sourceCode.className)) {
      code.className = sourceCode.className;
    } else if (label) {
      code.className = `language-${label.textContent.trim().toLowerCase()}`;
    }
    code.textContent = (sourceCode || source).textContent;
    pre.appendChild(code);
    block.replaceWith(pre);
  });
}

function buildGeminiResponse(element) {
  return cloneGeminiContent(element.querySelector(GEMINI_SELECTORS.response) || element);
}

/**
 * Reúne los adjuntos y el texto de la consulta, que Gemini muestra en contenedores separados.
 * 
 * @param {HTMLElement} element - Elemento <user-query>.
 * @returns {HTMLElement} Contenedor con todo el mensaje.
 */
function buildGeminiQuery(element) {
  const message = document.createElement('div');
  const files = element.querySelector(GEMINI_SELECTORS.userFiles);

  if (files) {
    const content = cloneGeminiContent(files);
    const images = content.querySelectorAll('img');
    const name = content.textContent.replace(/\s+/g, ' ').trim();
    if (images.length > 0) {
      message.append(...images);
    } else if (name) {
      const mark = document.createElement('p');
      mark.textContent = `[📎 Archivo: ${name}]`;
      message.appendChild(mark);
    }
  }

  const text = cloneGeminiContent(element.querySelector(GEMINI_SELECTORS.userText) || element);
  // Gemini oculta a los lectores de pantalla los mensajes de una sola línea porque ya los lee en un
  // rótulo aparte. Se ven en la página, pero el exportador los descartaría por esa marca.
  text.querySelectorAll(GEMINI_SELECTORS.userLine).forEach(line => line.removeAttribute('aria-hidden'));
  message.appendChild(text);
  return message;
}
