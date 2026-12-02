const PARTICIPANTS = ["Gustavo", "Késsia", "André", "Nana", "Gabriel"];
const STORAGE_KEY = "amigo-secreto-surpresa-v1";
const ANIMATION_DURATION = 1800;

const form = document.querySelector("#participant-form");
const participantSelect = document.querySelector("#participant");
const setupError = document.querySelector("#setup-error");
const game = document.querySelector("#game");
const activeParticipant = document.querySelector("#active-participant");
const gameMessage = document.querySelector("#game-message");
const gift = document.querySelector("#gift");
const drawButton = document.querySelector("#draw-button");
const result = document.querySelector("#result");
const drawnName = document.querySelector("#drawn-name");
const changeParticipantButton = document.querySelector("#change-participant");
const errorMessage = document.querySelector("#error-message");

function isValidAssignments(assignments) {
  if (assignments === null || typeof assignments !== "object" || Array.isArray(assignments)) {
    return false;
  }

  const keys = Object.keys(assignments);
  const values = Object.values(assignments);
  return keys.length === PARTICIPANTS.length
    && PARTICIPANTS.every((name) => PARTICIPANTS.includes(name) && keys.includes(name))
    && values.every((name) => PARTICIPANTS.includes(name))
    && new Set(values).size === PARTICIPANTS.length
    && PARTICIPANTS.every((name) => assignments[name] !== name);
}

function loadState() {
  const storedState = localStorage.getItem(STORAGE_KEY);
  if (storedState === null) {
    return { participant: null, assignments: null };
  }

  const state = JSON.parse(storedState);
  if (
    state === null
    || typeof state !== "object"
    || (state.participant !== null && !PARTICIPANTS.includes(state.participant))
    || (state.assignments !== null && !isValidAssignments(state.assignments))
  ) {
    throw new Error("Os dados salvos estão inválidos. Limpe os dados deste site no navegador para começar de novo.");
  }
  return state;
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function createAssignments() {
  const shuffled = [...PARTICIPANTS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }

  return Object.fromEntries(
    shuffled.map((participant, index) => [
      participant,
      shuffled[(index + 1) % shuffled.length],
    ]),
  );
}

function showError(message) {
  const target = game.hidden ? setupError : errorMessage;
  target.textContent = message;
  target.hidden = false;
}

function hideError() {
  setupError.textContent = "";
  setupError.hidden = true;
  errorMessage.textContent = "";
  errorMessage.hidden = true;
}

function displayGame(state) {
  form.hidden = true;
  game.hidden = false;
  activeParticipant.textContent = state.participant;

  if (state.assignments !== null) {
    revealResult(state.assignments[state.participant]);
  }
}

function revealResult(name) {
  drawnName.textContent = name;
  result.hidden = false;
  drawButton.hidden = true;
  gameMessage.textContent = "Feliz Natal! 🎄";
  gift.classList.add("is-open");
}

try {
  const state = loadState();
  if (state.participant !== null) {
    participantSelect.value = state.participant;
    displayGame(state);
  }
} catch (error) {
  showError(error instanceof Error ? error.message : "Não foi possível carregar os dados salvos.");
  form.querySelector("button[type='submit']").disabled = true;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  hideError();

  const participant = participantSelect.value;
  if (!PARTICIPANTS.includes(participant)) {
    showError("Escolha seu nome para continuar.");
    return;
  }

  try {
    const state = loadState();
    state.participant = participant;
    saveState(state);
    displayGame(state);
  } catch (error) {
    showError(error instanceof Error ? error.message : "Não foi possível salvar sua escolha.");
  }
});

drawButton.addEventListener("click", () => {
  hideError();
  drawButton.disabled = true;
  gameMessage.textContent = "Abrindo...";
  gift.classList.add("is-shaking");

  try {
    const state = loadState();
    if (state.participant === null) {
      throw new Error("Escolha seu nome antes de fazer o sorteio.");
    }

    if (state.assignments === null) {
      state.assignments = createAssignments();
      saveState(state);
    }

    window.setTimeout(() => {
      gift.classList.remove("is-shaking");
      revealResult(state.assignments[state.participant]);
      drawButton.disabled = false;
    }, ANIMATION_DURATION);
  } catch (error) {
    gift.classList.remove("is-shaking");
    drawButton.disabled = false;
    gameMessage.textContent = "Não foi possível concluir o sorteio.";
    showError(error instanceof Error ? error.message : "O navegador não conseguiu salvar o sorteio.");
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
  if (!drawButton.hidden && !drawButton.disabled) {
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
