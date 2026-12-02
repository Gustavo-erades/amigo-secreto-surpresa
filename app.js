const PARTICIPANTS = ["Gustavo", "Késsia", "André", "Nana", "Gabriel"];
const PARTICIPANT_KEY = "amigo-secreto-natal-participante";
const ORDER_KEY = "amigo-secreto-natal-ordem";
const ORDER_SEPARATOR = "|";
const ANIMATION_DURATION = 1800;

/**
 * @template {keyof HTMLElementTagNameMap} T
 * @param {T} tag - valor de tag.
 * @param {string} id - valor de id.
 * @returns {HTMLElementTagNameMap[T]} Resultado.
 */
function byId(tag, id) {
  const element = Array.from(document.querySelectorAll(tag)).find((item) => item.id === id);
  if (element === undefined) {
    throw new Error(`Elemento ${id} não encontrado.`);
  }
  return element;
}

const form = byId("form", "participant-form");
const participantSelect = byId("select", "participant");
const submitButton = byId("button", "submit-button");
const setupError = byId("p", "setup-error");
const game = byId("section", "game");
const activeParticipant = byId("strong", "active-participant");
const gameMessage = byId("p", "game-message");
const gift = byId("div", "gift");
const drawButton = byId("button", "draw-button");
const result = byId("div", "result");
const drawnName = byId("h2", "drawn-name");
const changeParticipantButton = byId("button", "change-participant");
const errorMessage = byId("p", "error-message");

/**
 * @param {string} name - valor de name.
 * @returns {boolean} Resultado.
 */
function isParticipant(name) {
  return PARTICIPANTS.includes(name);
}

/** @returns {string | null} Resultado. */
function loadParticipant() {
  const stored = localStorage.getItem(PARTICIPANT_KEY);
  if (stored === null) {
    return null;
  }
  if (!isParticipant(stored)) {
    throw new Error("Os dados salvos estão inválidos. Limpe os dados deste site no navegador para começar de novo.");
  }
  return stored;
}

/** @returns {string[] | null} Resultado. */
function loadOrder() {
  const stored = localStorage.getItem(ORDER_KEY);
  if (stored === null) {
    return null;
  }
  const order = stored.split(ORDER_SEPARATOR);
  if (order.length !== PARTICIPANTS.length || new Set(order).size !== order.length || !order.every((name) => isParticipant(name))) {
    throw new Error("Os dados salvos estão inválidos. Limpe os dados deste site no navegador para começar de novo.");
  }
  return order;
}

/** @returns {string[]} Resultado. */
function createOrder() {
  const shuffled = [...PARTICIPANTS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    const current = shuffled[index];
    const other = shuffled[randomIndex];
    if (current !== undefined && other !== undefined) {
      shuffled[index] = other;
      shuffled[randomIndex] = current;
    }
  }
  return shuffled;
}

/**
 * Cada pessoa tira a próxima da lista embaralhada, então ninguém tira a si mesmo.
 * @param {string[]} order - valor de order.
 * @param {string} participant - valor de participant.
 * @returns {string} Resultado.
 */
function drawnFor(order, participant) {
  const index = order.indexOf(participant);
  const drawn = order[(index + 1) % order.length];
  if (index === -1 || drawn === undefined) {
    throw new Error("Não foi possível encontrar seu sorteio.");
  }
  return drawn;
}

/** @param {string} message - valor de message. */
function showError(message) {
  const target = game.hidden === true ? setupError : errorMessage;
  target.textContent = message;
  target.hidden = false;
}

function hideError() {
  setupError.textContent = "";
  setupError.hidden = true;
  errorMessage.textContent = "";
  errorMessage.hidden = true;
}

/** @param {string} name - valor de name. */
function revealResult(name) {
  drawnName.textContent = name;
  result.hidden = false;
  drawButton.hidden = true;
  gameMessage.textContent = "Feliz Natal! 🎄";
  gift.classList.add("is-open");
}

/** @param {string} participant - valor de participant. */
function displayGame(participant) {
  form.hidden = true;
  game.hidden = false;
  activeParticipant.textContent = participant;
  result.hidden = true;
  drawButton.hidden = false;
  gameMessage.textContent = "Toque no presente";
  gift.classList.remove("is-open");

  const order = loadOrder();
  if (order !== null) {
    revealResult(drawnFor(order, participant));
  }
}

/**
 * @param {unknown} error - valor de error.
 * @param {string} fallback - valor de fallback.
 * @returns {string} Resultado.
 */
function messageOf(error, fallback) {
  return error instanceof Error ? error.message : fallback;
}

try {
  const participant = loadParticipant();
  if (participant !== null) {
    participantSelect.value = participant;
    displayGame(participant);
  }
} catch (error) {
  showError(messageOf(error, "Não foi possível carregar os dados salvos."));
  submitButton.disabled = true;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  hideError();

  const participant = participantSelect.value;
  if (!isParticipant(participant)) {
    showError("Escolha seu nome para continuar.");
    return;
  }

  try {
    localStorage.setItem(PARTICIPANT_KEY, participant);
    displayGame(participant);
  } catch (error) {
    showError(messageOf(error, "Não foi possível salvar sua escolha."));
  }
});

drawButton.addEventListener("click", () => {
  hideError();
  drawButton.disabled = true;
  gameMessage.textContent = "Abrindo...";
  gift.classList.add("is-shaking");

  try {
    const participant = loadParticipant();
    if (participant === null) {
      throw new Error("Escolha seu nome antes de fazer o sorteio.");
    }

    let order = loadOrder();
    if (order === null) {
      order = createOrder();
      localStorage.setItem(ORDER_KEY, order.join(ORDER_SEPARATOR));
    }
    const drawn = drawnFor(order, participant);

    window.setTimeout(() => {
      gift.classList.remove("is-shaking");
      revealResult(drawn);
      drawButton.disabled = false;
    }, ANIMATION_DURATION);
  } catch (error) {
    gift.classList.remove("is-shaking");
    drawButton.disabled = false;
    gameMessage.textContent = "Não foi possível concluir o sorteio.";
    showError(messageOf(error, "O navegador não conseguiu salvar o sorteio."));
  }
});

changeParticipantButton.addEventListener("click", () => {
  hideError();
  game.hidden = true;
  form.hidden = false;
  participantSelect.value = "";
  participantSelect.focus();
});

function openGiftFromBox() {
  if (drawButton.hidden !== true && !drawButton.disabled) {
    drawButton.click();
  }
}

gift.addEventListener("click", openGiftFromBox);
gift.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    openGiftFromBox();
  }
});
