/**
 * @file claude.js
 * 
 * Implementa los selectores DOM específicos y la lógica de extracción para la interfaz de Claude.ai.
 * Mantener esta lógica en un archivo dedicado aísla las actualizaciones de interfaz que Claude pueda sufrir
 * del resto de los componentes y adaptadores de la extensión.
 */

// Se usan los data-testid porque las clases CSS de Claude se generan al compilar y cambian con frecuencia.
const CLAUDE_SELECTORS = {
  row: '[data-testid="transcript-row"]',
  user: '[data-testid="user-message"]',
  assistant: '[data-testid="assistant-message"]',
  attachment: '[data-testid="file-thumbnail"], [data-testid="file-card-block"]',
  interfaceOnly: '[data-find-omitted], [role="toolbar"], [role="status"], time'
};

// Se registra en el objeto global window para que content.js pueda invocarlo de forma dinámica.
window.IAChatExporterClaudeParser = {
  
  /**
   * Extrae la conversación completa y el título del DOM de Claude.ai.
   * Es asíncrono porque Claude vacía los mensajes alejados de la zona visible y hay que recorrer el chat.
   * 
   * @returns {Promise<object>} Título, lista de mensajes y aviso opcional si faltan mensajes.
   */
  async parseChat() {
    try {
      const { rows, reachedEnd } = await collectClaudeRows();
      const messages = rows.map(buildClaudeMessage).filter(Boolean);

      return {
        title: getClaudeTitle() || 'Conversación de Claude',
        messages: messages,
        warning: getMissingRowsWarning(rows, reachedEnd)
      };
    } catch (error) {
      // Se utiliza try-catch para capturar fallos inesperados y evitar que rompan el flujo de ejecución global.
      console.error('Error al extraer el DOM de Claude.ai:', error);
      throw new Error('No se pudo leer la estructura del chat de Claude.ai. La interfaz de Anthropic puede haber cambiado.');
    }
  }
};

/**
 * Obtiene el título desde el sidebar o, si no está disponible, desde la pestaña del navegador.
 * 
 * @returns {string} Título de la conversación o cadena vacía.
 */
function getClaudeTitle() {
  const activeSidebarItem = document.querySelector('a[href^="/chat/"].bg-accent, a[href^="/chat/"].bg-bg-200, [class*="active"] a[href^="/chat/"]');
  const sidebarTitle = activeSidebarItem ? activeSidebarItem.textContent.trim() : '';

  return sidebarTitle || document.title
    .replace(' - Claude', '')
    .replace('Claude - ', '')
    .replace(/^Claude$/, '')
    .trim();
}

/**
 * Recorre el chat de arriba abajo y copia cada fila mientras está cargada.
 * 
 * @returns {Promise<{rows: HTMLElement[], reachedEnd: boolean}>} Copias en orden cronológico y si se llegó al final.
 */
async function collectClaudeRows() {
  const firstRow = getRenderedElements(document, CLAUDE_SELECTORS.row)[0];
  if (!firstRow) return { rows: [], reachedEnd: true };

  const collected = new Map();
  const { reachedEnd } = await walkThroughChat(
    findScrollContainer(firstRow),
    hasEmptyVisibleRow,
    () => captureLoadedRows(collected)
  );

  const rows = Array.from(collected.values()).sort((a, b) => getRowIndex(a) - getRowIndex(b));
  return { rows, reachedEnd };
}

function hasEmptyVisibleRow(scroller) {
  const loadedRow = getRenderedElements(document, CLAUDE_SELECTORS.row)[0];
  if (!loadedRow) return true;

  const { top, bottom } = getVisibleArea(scroller);

  return Array.from(loadedRow.parentElement.children).some(row => {
    // El marcador final de Claude siempre está vacío y no representa un mensaje.
    if (row.matches(CLAUDE_SELECTORS.row) || row.hasAttribute('data-rows-waiting')) return false;
    const box = row.getBoundingClientRect();
    return box.height > 0 && box.bottom > top && box.top < bottom && !row.firstElementChild;
  });
}

/**
 * Guarda copias de las filas cargadas, porque Claude eliminará el contenido original al avanzar.
 * 
 * @param {Map<number, HTMLElement>} collected - Filas ya copiadas, por posición.
 */
function captureLoadedRows(collected) {
  getRenderedElements(document, CLAUDE_SELECTORS.row).forEach(row => {
    const index = getRowIndex(row);
    const saved = collected.get(index);
    // Una fila puede capturarse a medio cargar: se conserva la versión más completa.
    if (!saved || row.textContent.length > saved.textContent.length) {
      collected.set(index, row.cloneNode(true));
    }
  });
}

function getRowIndex(row) {
  return Number(row.getAttribute('data-index'));
}

/**
 * Comprueba si hay huecos en la numeración de filas para no entregar un archivo incompleto sin avisar.
 * 
 * @param {HTMLElement[]} rows - Filas copiadas y ordenadas.
 * @param {boolean} reachedEnd - Si el recorrido llegó al final del chat.
 * @returns {string} Aviso para el usuario o cadena vacía si están todas.
 */
function getMissingRowsWarning(rows, reachedEnd) {
  if (rows.length === 0) return '';
  if (!reachedEnd) return 'Exportación incompleta: no se pudo llegar al final del chat.';

  // La numeración de Claude empieza en 0, lo que permite detectar también si falta el inicio.
  const expected = getRowIndex(rows[rows.length - 1]) + 1;
  const missing = expected - rows.length;
  return missing > 0 ? `Exportación incompleta: no se pudieron cargar ${missing} mensaje(s).` : '';
}

/**
 * Convierte una fila copiada en un mensaje del modelo común.
 * 
 * @param {HTMLElement} row - Copia de la fila.
 * @returns {{author: string, element: HTMLElement}|null} Mensaje o null si la fila no contiene ninguno.
 */
function buildClaudeMessage(row) {
  replaceAttachments(row);

  const assistant = row.querySelector(CLAUDE_SELECTORS.assistant);
  if (assistant) {
    assistant.querySelectorAll(CLAUDE_SELECTORS.interfaceOnly).forEach(node => {
      // Las tarjetas de archivo pueden estar dentro de zonas de interfaz: se conserva solo su marca.
      node.replaceWith(...node.querySelectorAll('[data-iachat-attachment]'));
    });
    removeCodeLabels(assistant);
    return { author: 'ai', element: assistant };
  }

  // Los adjuntos del usuario están fuera del nodo de texto, así que se reúnen en un mismo contenedor.
  const element = document.createElement('div');
  const userText = row.querySelector(CLAUDE_SELECTORS.user);
  row.querySelectorAll('img, [data-iachat-attachment]').forEach(node => {
    if (!userText || !userText.contains(node)) element.appendChild(node);
  });
  if (userText) element.appendChild(userText);

  return element.childNodes.length > 0 ? { author: 'user', element: element } : null;
}

/**
 * Sustituye las tarjetas de archivo por una marca de texto, ya que su nombre suele ir dentro de
 * botones que el exportador descarta. Las imágenes adjuntas por el usuario se dejan para el exportador.
 * 
 * @param {HTMLElement} row - Copia de la fila.
 */
function replaceAttachments(row) {
  row.querySelectorAll(CLAUDE_SELECTORS.attachment).forEach(card => {
    const isGeneratedFile = card.matches('[data-testid="file-card-block"]');
    if (!isGeneratedFile && card.querySelector('img')) return;
    const labelled = card.matches('[aria-label]') ? card : card.querySelector('[aria-label]');
    const name = getSeparatedText(card, ' · ') || (labelled ? labelled.getAttribute('aria-label').trim() : '');
    const mark = document.createElement('p');
    mark.setAttribute('data-iachat-attachment', '');
    mark.textContent = name ? `[📎 Archivo: ${name}]` : '[📎 Archivo]';
    card.replaceWith(mark);
  });
}
