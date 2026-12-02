const PARTICIPANT_KEY = "amigo-secreto-natal-participante";
const ANIMATION_DURATION = 1800;
const config = window.SUPABASE_CONFIG;
const isConfigured = config !== undefined
  && typeof config.url === "string"
  && typeof config.anonKey === "string"
  && config.url.startsWith("https://")
  && config.anonKey.length > 20
  && !config.url.includes("SEU_PROJECT_REF")
  && !config.anonKey.includes("SUA_CHAVE_PUBLICA");
const supabaseLibrary = window.supabase;
const supabaseClient = isConfigured && supabaseLibrary !== undefined
  ? supabaseLibrary.createClient(config.url, config.anonKey)
  : null;

/**
 * @template {keyof HTMLElementTagNameMap} T
 * @param {T} tag - Tag do elemento.
 * @param {string} id - ID do elemento.
 * @returns {HTMLElementTagNameMap[T]} Elemento encontrado.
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
const giftOpenSound = byId("audio", "gift-open-sound");
const audioStatus = byId("p", "audio-status");
const soundCloudPlayer = byId("iframe", "soundcloud-player");
const musicToggle = byId("button", "music-toggle");

let participants = [];
let currentParticipant = null;
let soundCloudWidget;
let soundCloudReady = false;
let soundCloudPlaying = false;

/**
 * @param {string} message - Mensagem a exibir.
 * @returns {void}
 */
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

/**
 * @param {string} message - Mensagem a exibir.
 * @returns {void}
 */
function setAudioStatus(message) {
  audioStatus.textContent = message;
}

if (window.location.protocol === "file:") {
  setAudioStatus("Para ativar o SoundCloud, abra o site pelo GitHub Pages ou por um servidor HTTP/HTTPS.");
} else if (window.SC !== undefined) {
  soundCloudWidget = window.SC.Widget(soundCloudPlayer);
  soundCloudWidget.bind(window.SC.Widget.Events.READY, () => {
    soundCloudReady = true;
    musicToggle.disabled = false;
    musicToggle.textContent = "♫ Ativar música";
    setAudioStatus("");
    soundCloudWidget.bind(window.SC.Widget.Events.PLAY, () => {
      soundCloudPlaying = true;
      musicToggle.textContent = "♫ Pausar música";
      musicToggle.setAttribute("aria-pressed", "true");
      setAudioStatus("");
    });
    soundCloudWidget.bind(window.SC.Widget.Events.PAUSE, () => {
      soundCloudPlaying = false;
      musicToggle.textContent = "♫ Ativar música";
      musicToggle.setAttribute("aria-pressed", "false");
    });
    soundCloudWidget.bind(window.SC.Widget.Events.FINISH, () => {
      soundCloudWidget.seekTo(0);
      soundCloudWidget.play();
    });
  });
  window.setTimeout(() => {
    if (soundCloudReady === false) {
      setAudioStatus("O SoundCloud não respondeu. Verifique a conexão e recarregue a página.");
    }
  }, 10000);
} else {
  setAudioStatus("Não foi possível carregar o player de áudio do SoundCloud.");
}

musicToggle.addEventListener("click", () => {
  if (!soundCloudReady || soundCloudWidget === undefined) {
    setAudioStatus("O áudio ainda está carregando. Tente novamente em instantes.");
    return;
  }
  if (soundCloudPlaying) {
    soundCloudWidget.pause();
  } else {
    soundCloudWidget.play();
  }
});

/**
 * @param {unknown} error - Erro recebido.
 * @param {string} fallback - Mensagem padrão.
 * @returns {string} Mensagem de erro.
 */
function messageOf(error, fallback) {
  return error instanceof Error ? error.message : fallback;
}

/**
 * @returns {{ id: string | null, name: string } | null} Participante salvo.
 */
function loadSavedParticipant() {
  const stored = localStorage.getItem(PARTICIPANT_KEY);
  if (stored === null) {
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(stored);
  } catch {
    return { id: null, name: stored };
  }

  if (typeof parsed === "string") {
    return { id: null, name: parsed };
  }
  if (
    parsed === null
    || typeof parsed !== "object"
    || typeof parsed.name !== "string"
    || (parsed.id !== null && typeof parsed.id !== "string" && typeof parsed.id !== "number")
  ) {
    throw new Error("O participante salvo neste navegador está inválido. Escolha seu nome novamente.");
  }
  return { id: parsed.id === null ? null : String(parsed.id), name: parsed.name };
}

/**
 * @param {{ id: string, nome: string }} participant - Participante selecionado.
 * @returns {void}
 */
function saveParticipant(participant) {
  localStorage.setItem(PARTICIPANT_KEY, JSON.stringify({
    id: participant.id,
    name: participant.nome,
  }));
}

/**
 * @returns {Promise<Array<{ id: string, nome: string, jaSaiu: number | null }>>} Pessoas cadastradas.
 */
async function fetchPeople() {
  if (supabaseClient === null) {
    throw new Error("Configure a URL e a chave pública do Supabase em supabase-config.js.");
  }

  const { data, error } = await supabaseClient
    .from("Pessoas")
    .select("id,nome,jaSaiu")
    .order("id", { ascending: true });

  if (error !== null) {
    throw new Error(`Não foi possível carregar Pessoas: ${error.message}`);
  }
  if (data === null) {
    throw new Error("O Supabase não retornou a lista de Pessoas.");
  }

  return data.map((person) => {
    if (person.id === null || typeof person.nome !== "string") {
      throw new Error("Há um registro de Pessoa sem ID ou nome válido.");
    }
    return {
      id: String(person.id),
      nome: person.nome,
      jaSaiu: person.jaSaiu === null ? null : Number(person.jaSaiu),
    };
  });
}

/**
 * @returns {Promise<Array<{ pessoa_id: string | null, tireipessoa_id: string | null }>>} Sorteios registrados.
 */
async function fetchDraws() {
  if (supabaseClient === null) {
    throw new Error("Configure a URL e a chave pública do Supabase em supabase-config.js.");
  }

  const { data, error } = await supabaseClient
    .from("tirouquem")
    .select("pessoa_id,tireipessoa_id");

  if (error !== null) {
    throw new Error(`Não foi possível carregar tirouquem: ${error.message}`);
  }
  if (data === null) {
    throw new Error("O Supabase não retornou os sorteios registrados.");
  }

  return data.map((draw) => ({
    pessoa_id: draw.pessoa_id === null ? null : String(draw.pessoa_id),
    tireipessoa_id: draw.tireipessoa_id === null ? null : String(draw.tireipessoa_id),
  }));
}

/**
 * @param {Array<{ id: string, nome: string, jaSaiu: number | null }>} people - Pessoas carregadas.
 * @returns {void}
 */
function populateParticipantSelect(people) {
  participantSelect.options.length = 1;
  for (const person of people) {
    const option = document.createElement("option");
    option.value = person.id;
    option.textContent = person.nome;
    participantSelect.append(option);
  }
  participantSelect.disabled = false;
  submitButton.disabled = false;
}

/**
 * @param {Array<{ pessoa_id: string | null, tireipessoa_id: string | null }>} draws - Sorteios.
 * @param {{ id: string, nome: string }} participant - Pessoa que sorteou.
 * @param {Array<{ id: string, nome: string, jaSaiu: number | null }>} people - Pessoas cadastradas.
 * @returns {{ id: string, nome: string, jaSaiu: number | null } | null} Pessoa sorteada.
 */
function targetForParticipant(draws, participant, people) {
  const matches = draws.filter((draw) => draw.pessoa_id === participant.id);
  if (matches.length > 1) {
    throw new Error(`${participant.nome} tem mais de um sorteio registrado. Corrija os registros em tirouquem.`);
  }
  const targetId = matches[0]?.tireipessoa_id;
  if (targetId === undefined || targetId === null) {
    return null;
  }
  const target = people.find((person) => person.id === targetId);
  if (target === undefined) {
    throw new Error("O sorteio aponta para uma Pessoa que não existe mais na tabela Pessoas.");
  }
  return target;
}

/**
 * @param {Array<{ id: string, nome: string, jaSaiu: number | null }>} drawers - Participantes restantes.
 * @param {Array<{ id: string, nome: string, jaSaiu: number | null }>} targets - Alvos restantes.
 * @returns {boolean} Se todos ainda podem receber um sorteio sem tirar a si mesmos.
 */
function canCompleteDraw(drawers, targets) {
  if (drawers.length === 0) {
    return targets.length === 0;
  }
  if (drawers.length !== targets.length) {
    return false;
  }

  const choices = drawers
    .map((drawer) => ({
      drawer,
      available: targets.filter((target) => target.id !== drawer.id),
    }))
    .sort((left, right) => left.available.length - right.available.length);
  const next = choices[0];
  if (next === undefined || next.available.length === 0) {
    return false;
  }

  const remainingDrawers = drawers.filter((drawer) => drawer.id !== next.drawer.id);
  return next.available.some((target) => canCompleteDraw(
    remainingDrawers,
    targets.filter((candidate) => candidate.id !== target.id),
  ));
}

/**
 * @param {{ id: string, nome: string }} participant - Pessoa atual.
 * @returns {Promise<{ id: string, nome: string, jaSaiu: number | null }>} Alvo sorteado.
 */
async function drawPerson(participant) {
  if (supabaseClient === null) {
    throw new Error("Configure o Supabase antes de sortear.");
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const [people, draws] = await Promise.all([fetchPeople(), fetchDraws()]);
    const existing = targetForParticipant(draws, participant, people);
    if (existing !== null) {
      return existing;
    }

    const assignedDrawers = new Set(
      draws
        .map((draw) => draw.pessoa_id)
        .filter((id) => id !== null),
    );
    const assignedTargets = new Set(
      draws
        .map((draw) => draw.tireipessoa_id)
        .filter((id) => id !== null),
    );
    const availableTargets = people.filter((person) => (
      (person.jaSaiu === null || person.jaSaiu === 0)
      && !assignedTargets.has(person.id)
    ));
    const possibleTargets = availableTargets.filter((person) => person.id !== participant.id);
    const remainingDrawers = people.filter((person) => (
      person.id !== participant.id && !assignedDrawers.has(person.id)
    ));

    const feasibleTargets = possibleTargets.filter((target) => {
      const futureTargets = availableTargets.filter((person) => person.id !== target.id);
      return canCompleteDraw(remainingDrawers, futureTargets);
    });
    if (feasibleTargets.length === 0) {
      throw new Error("Não há um sorteio possível sem repetir nomes. Confira jaSaiu e os registros de tirouquem.");
    }

    const target = feasibleTargets[Math.floor(Math.random() * feasibleTargets.length)];
    if (target === undefined) {
      throw new Error("Não foi possível escolher um nome para o sorteio.");
    }

    const previousJaSaiu = target.jaSaiu;
    let claimQuery = supabaseClient
      .from("Pessoas")
      .update({ jaSaiu: 1 })
      .eq("id", target.id);
    claimQuery = previousJaSaiu === null
      ? claimQuery.is("jaSaiu", null)
      : claimQuery.eq("jaSaiu", previousJaSaiu);
    const { data: claim, error: claimError } = await claimQuery.select("id").maybeSingle();

    if (claimError !== null) {
      throw new Error(`Não foi possível reservar o nome sorteado: ${claimError.message}`);
    }
    if (claim === null) {
      continue;
    }

    let existingAfterClaim;
    try {
      const latestDraws = await fetchDraws();
      existingAfterClaim = targetForParticipant(latestDraws, participant, people);
      if (existingAfterClaim !== null) {
        await rollbackTarget(target, previousJaSaiu);
        return existingAfterClaim;
      }
    } catch (error) {
      await rollbackTarget(target, previousJaSaiu);
      throw error;
    }

    const { error: insertError } = await supabaseClient
      .from("tirouquem")
      .insert({
        pessoa_id: Number(participant.id),
        tireipessoa_id: Number(target.id),
      });

    if (insertError !== null) {
      try {
        await rollbackTarget(target, previousJaSaiu);
      } catch (rollbackError) {
        throw new Error(
          `Falha ao registrar o sorteio (${insertError.message}) e ao liberar o nome (${messageOf(rollbackError, "erro desconhecido")}).`,
        );
      }
      throw new Error(`Não foi possível registrar o sorteio: ${insertError.message}`);
    }

    target.jaSaiu = 1;
    return target;
  }

  throw new Error("Outro sorteio acabou de reservar esse nome. Tente novamente.");
}

/**
 * @param {{ id: string, nome: string, jaSaiu: number | null }} target - Alvo reservado.
 * @param {number | null} previousValue - Valor anterior de jaSaiu.
 * @returns {Promise<void>} Conclusão da reversão.
 */
async function rollbackTarget(target, previousValue) {
  if (supabaseClient === null) {
    throw new Error("O cliente Supabase não está configurado.");
  }

  const { data, error } = await supabaseClient
    .from("Pessoas")
    .update({ jaSaiu: previousValue })
    .eq("id", target.id)
    .eq("jaSaiu", 1)
    .select("id")
    .maybeSingle();

  if (error !== null) {
    throw new Error(`Não foi possível reverter jaSaiu: ${error.message}`);
  }
  if (data === null) {
    throw new Error("Não foi possível confirmar a reversão de jaSaiu.");
  }
}

/**
 * @param {{ id: string, nome: string }} participant - Participante selecionado.
 * @param {{ id: string, nome: string, jaSaiu: number | null } | null} target - Alvo já sorteado, se houver.
 * @param {boolean} playSound - Se deve tocar o som de abertura.
 * @returns {void}
 */
function displayGame(participant, target, playSound = false) {
  currentParticipant = participant;
  form.hidden = true;
  game.hidden = false;
  activeParticipant.textContent = participant.nome;
  result.hidden = true;
  drawButton.hidden = false;
  gameMessage.textContent = "Toque no presente";
  gift.classList.remove("is-open");
  if (target !== null) {
    revealResult(target.nome, playSound);
  }
}

/**
 * @param {string} name - Nome sorteado.
 * @param {boolean} playSound - Se deve tocar o efeito.
 * @returns {void}
 */
function revealResult(name, playSound = false) {
  drawnName.textContent = name;
  result.hidden = false;
  drawButton.hidden = true;
  gameMessage.textContent = "Feliz Natal! 🎄";
  gift.classList.add("is-open");
  if (playSound) {
    playGiftOpenSound();
  }
}

function playGiftOpenSound() {
  giftOpenSound.currentTime = 0;
  giftOpenSound.play().catch(() => {
    setAudioStatus("Não foi possível tocar o efeito. Confira assets/audio/caixa-aberta.mp3.");
  });
}

/**
 * @param {{ id: string, nome: string, jaSaiu: number | null }[]} people - Pessoas do banco.
 * @param {{ id: string | null, name: string }} saved - Participante salvo.
 * @returns {{ id: string, nome: string, jaSaiu: number | null } | null} Pessoa correspondente.
 */
function resolveSavedParticipant(people, saved) {
  const byId = saved.id === null ? undefined : people.find((person) => person.id === saved.id);
  if (byId !== undefined) {
    return byId;
  }
  const matches = people.filter((person) => person.nome === saved.name);
  if (matches.length > 1) {
    throw new Error(`Há mais de uma pessoa chamada ${saved.name}. A seleção salva não pode ser identificada.`);
  }
  return matches[0] ?? null;
}

async function initialize() {
  if (!isConfigured) {
    throw new Error("Preencha url e anonKey em supabase-config.js com os dados do projeto Supabase.");
  }
  if (supabaseClient === null) {
    throw new Error("A biblioteca supabase-js não carregou. Verifique a conexão e recarregue.");
  }

  participants = await fetchPeople();
  if (participants.length === 0) {
    throw new Error(
      'O Supabase retornou zero linhas de Pessoas. Confira a Project URL e se a política RLS permite SELECT para a chave pública.',
    );
  }

  populateParticipantSelect(participants);
  const savedParticipant = loadSavedParticipant();
  if (savedParticipant === null) {
    return;
  }

  const participant = resolveSavedParticipant(participants, savedParticipant);
  if (participant === null) {
    throw new Error("O participante salvo não existe mais em Pessoas. Escolha outro nome.");
  }

  saveParticipant(participant);
  participantSelect.value = participant.id;
  const draws = await fetchDraws();
  displayGame(participant, targetForParticipant(draws, participant, participants));
}

initialize().catch((error) => {
  showError(messageOf(error, "Não foi possível conectar ao Supabase."));
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideError();

  const participant = participants.find((person) => person.id === participantSelect.value);
  if (participant === undefined) {
    showError("Escolha um nome carregado da tabela Pessoas.");
    return;
  }

  submitButton.disabled = true;
  participantSelect.disabled = true;
  try {
    saveParticipant(participant);
    const draws = await fetchDraws();
    displayGame(participant, targetForParticipant(draws, participant, participants), true);
  } catch (error) {
    showError(messageOf(error, "Não foi possível abrir o sorteio."));
  } finally {
    if (form.hidden === false) {
      submitButton.disabled = false;
      participantSelect.disabled = false;
    }
  }
});

drawButton.addEventListener("click", async () => {
  hideError();
  if (currentParticipant === null) {
    showError("Escolha seu nome antes de fazer o sorteio.");
    return;
  }

  drawButton.disabled = true;
  gameMessage.textContent = "Abrindo...";
  gift.classList.add("is-shaking");

  try {
    const target = await drawPerson(currentParticipant);
    window.setTimeout(() => {
      gift.classList.remove("is-shaking");
      revealResult(target.nome, true);
      drawButton.disabled = false;
    }, ANIMATION_DURATION);
  } catch (error) {
    gift.classList.remove("is-shaking");
    drawButton.disabled = false;
    gameMessage.textContent = "Não foi possível concluir o sorteio.";
    showError(messageOf(error, "O Supabase não conseguiu salvar o sorteio."));
  }
});

changeParticipantButton.addEventListener("click", () => {
  hideError();
  currentParticipant = null;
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
