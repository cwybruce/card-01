// main.js — Tidebound Lanterns game flow: deal, lead, answer, resolve, Kindle,
// draw, and the win/loss screens. Rules live in rules.js, drawing in render.js.

import { buildDeck, cardById, seededRandom, shuffle } from './cards.js';
import {
  HAND_SIZE, START_LIFE, previewPlay, resolveTrick, wardenFollow, wardenLead,
} from './rules.js';
import {
  endOverlayHtml, hideOverlay, renderHand, renderPanels, renderPlayed,
  setBanner, setHint, showOverlay, spawnFloater, titleOverlayHtml,
} from './render.js';
import {
  isMuted, playCardSound, playClashSound, playFanfare, playLoseTrickSound,
  playWinTrickSound, setMuted,
} from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const shot = params.get('shot');
let rng = seededRandom(seed);

const state = {
  deck: [], playerHand: [], oppHand: [],
  playerLife: START_LIFE, oppLife: START_LIFE,
  playerLanterns: 0, oppLanterns: 0,
  playerTricks: 0, oppTricks: 0,
  trick: 1, leader: 'player', phase: 'title',
  playerPlayed: null, oppPlayed: null,
  streak: 0, streakOwner: null, bestStreak: 0, damageDealt: 0,
};

const playerHandEl = document.getElementById('player-hand');
const oppHandEl = document.getElementById('opp-hand');

function drawCards(hand, count) {
  for (let i = 0; i < count && state.deck.length > 0; i++) hand.push(state.deck.pop());
}

function sortHand(hand) {
  const order = { ember: 0, leaf: 1, tide: 2, star: 3 };
  hand.sort((a, b) => order[a.suit] - order[b.suit] || a.value - b.value);
}

function refresh(interactive = false) {
  sortHand(state.playerHand);
  sortHand(state.oppHand);
  renderPanels(state);
  renderPlayed(state);
  renderHand(oppHandEl, state.oppHand, { small: true });
  playerHandEl.classList.toggle('locked', !interactive);
  renderHand(playerHandEl, state.playerHand, {
    interactive,
    onPlay: playPlayerCard,
    onHover: (card) => {
      if (state.phase === 'player-turn') setHint(previewPlay(card, state.oppPlayed));
    },
  });
}

function newGame() {
  rng = seededRandom(seed + state.trick * 7919 + Math.floor(Math.random() * 100000));
  state.deck = shuffle(buildDeck(), rng);
  state.playerHand = [];
  state.oppHand = [];
  drawCards(state.playerHand, HAND_SIZE);
  drawCards(state.oppHand, HAND_SIZE);
  state.playerLife = START_LIFE;
  state.oppLife = START_LIFE;
  state.playerLanterns = 0;
  state.oppLanterns = 0;
  state.playerTricks = 0;
  state.oppTricks = 0;
  state.trick = 1;
  state.leader = 'player';
  state.playerPlayed = null;
  state.oppPlayed = null;
  state.streak = 0;
  state.streakOwner = null;
  state.bestStreak = 0;
  state.damageDealt = 0;
  hideOverlay();
  beginTrick();
}

function beginTrick() {
  state.playerPlayed = null;
  state.oppPlayed = null;
  if (state.playerHand.length === 0 && state.oppHand.length === 0) {
    endGame(state.playerLife >= state.oppLife);
    return;
  }
  if (state.leader === 'opp') {
    state.phase = 'opp-leading';
    refresh(false);
    setBanner('The Warden leads…');
    setHint('Watch the card that lands — then answer it.');
    setTimeout(() => {
      const card = wardenLead(state.oppHand, state.playerHand, rng);
      removeFrom(state.oppHand, card);
      state.oppPlayed = card;
      state.phase = 'player-turn';
      playCardSound();
      refresh(true);
      setBanner(`The Warden leads ${card.label}. Your answer?`);
      setHint('Hover a card to preview the trick, then click to play it.');
    }, shot ? 0 : 650);
  } else {
    state.phase = 'player-turn';
    refresh(true);
    setBanner('You lead this trick. Choose a card the Warden hates to answer.');
    setHint('Click a card — or press 1–6. ★ Star trumps, 1 topples 9.');
  }
}

function removeFrom(hand, card) {
  const index = hand.findIndex((c) => c.id === card.id);
  if (index >= 0) hand.splice(index, 1);
}

function playPlayerCard(card) {
  if (state.phase !== 'player-turn') return;
  removeFrom(state.playerHand, card);
  state.playerPlayed = card;
  playCardSound();
  if (state.leader === 'player') {
    state.phase = 'opp-answering';
    refresh(false);
    setBanner(`You lead ${card.label}. The Warden studies your open hand…`);
    setHint('');
    setTimeout(() => {
      const answer = wardenFollow(state.oppHand, card);
      removeFrom(state.oppHand, answer);
      state.oppPlayed = answer;
      refresh(false);
      setTimeout(resolveCurrentTrick, shot ? 0 : 620);
    }, shot ? 0 : 700);
  } else {
    state.phase = 'resolving';
    refresh(false);
    setTimeout(resolveCurrentTrick, shot ? 0 : 620);
  }
}

function resolveCurrentTrick() {
  const lead = state.leader === 'player' ? state.playerPlayed : state.oppPlayed;
  const follow = state.leader === 'player' ? state.oppPlayed : state.playerPlayed;
  const result = resolveTrick(lead, follow);
  let winner = null;
  if (result.winner !== 'clash') {
    winner = (result.winner === 'a') === (state.leader === 'player') ? 'player' : 'opp';
  }

  if (winner === null) {
    state.playerLife -= result.damage;
    state.oppLife -= result.damage;
    state.streak = 0;
    state.streakOwner = null;
    playClashSound();
    spawnFloater(`−${result.damage} ♥`, 'player', 'damage');
    spawnFloater(`−${result.damage} ♥`, 'opp', 'damage');
    setBanner(result.reason, 'clash');
  } else {
    if (state.streakOwner === winner) state.streak += 1;
    else { state.streakOwner = winner; state.streak = 1; }
    if (winner === 'player') state.bestStreak = Math.max(state.bestStreak, state.streak);
    const kindleBonus = state.streak >= 2 ? state.streak - 1 : 0;
    const damage = result.damage + kindleBonus;
    const winningCard = winner === 'player' ? state.playerPlayed : state.oppPlayed;
    let extra = '';
    if (winningCard.value === 9) {
      if (winner === 'player') state.playerLife = Math.min(START_LIFE, state.playerLife + 2);
      else state.oppLife = Math.min(START_LIFE, state.oppLife + 2);
      extra = ' · Crown heals ♥2';
      spawnFloater('+2 ♥', winner, 'heal');
    }
    if (winner === 'player') {
      state.oppLife -= damage;
      state.playerLanterns += 1;
      state.playerTricks += 1;
      state.damageDealt += damage;
      playWinTrickSound(state.streak);
      spawnFloater(`−${damage} ♥`, 'opp', 'damage');
      setBanner(`🏮 Your lantern lights! ${result.reason} · ${damage} damage${kindleBonus ? ` (Kindle +${kindleBonus})` : ''}${extra}`, 'win');
    } else {
      state.playerLife -= damage;
      state.oppLanterns += 1;
      state.oppTricks += 1;
      playLoseTrickSound();
      spawnFloater(`−${damage} ♥`, 'player', 'damage');
      setBanner(`The Warden takes it. ${result.reason} · ${damage} damage${kindleBonus ? ` (Kindle +${kindleBonus})` : ''}${extra}`, 'lose');
    }
    state.leader = winner;
  }
  refresh(false);
  setHint(state.deck.length > 0 ? 'Both duelists draw…' : 'The deck is spent — every card counts now.');

  setTimeout(() => {
    if (state.oppLife <= 0 || state.playerLife <= 0) {
      endGame(state.oppLife <= 0 && state.playerLife > 0
        ? true
        : state.playerLife > state.oppLife);
      return;
    }
    drawCards(state.playerHand, 1);
    drawCards(state.oppHand, 1);
    state.trick += 1;
    beginTrick();
  }, shot ? 0 : 1650);
}

function endGame(won) {
  state.phase = 'ended';
  refresh(false);
  playFanfare(won);
  setBanner(won ? '🏮 Victory — the harbour lights are yours.' : '🌑 Defeat — the Warden keeps the lights.', won ? 'win' : 'lose');
  setHint('');
  showOverlay(endOverlayHtml(won, state));
  document.getElementById('again-btn').addEventListener('click', newGame);
}

// ---------- staged scenes for screenshots (?shot=title|play|win|lose) ----------
function stageShot(kind) {
  state.deck = shuffle(buildDeck(), seededRandom(42)).slice(0, 13);
  state.playerHand = ['ember-8', 'tide-3', 'leaf-9', 'star-4', 'tide-1', 'ember-5'].map(cardById);
  state.oppHand = ['leaf-7', 'ember-2', 'tide-8', 'star-9', 'leaf-4', 'ember-6'].map(cardById);
  state.playerLife = 17;
  state.oppLife = 13;
  state.playerLanterns = 5;
  state.oppLanterns = 3;
  state.playerTricks = 5;
  state.oppTricks = 3;
  state.trick = 9;
  state.streak = 2;
  state.streakOwner = 'player';
  state.bestStreak = 3;
  state.damageDealt = 19;
  if (kind === 'play') {
    state.leader = 'opp';
    state.oppPlayed = cardById('ember-9');
    state.phase = 'player-turn';
    refresh(true);
    setBanner('The Warden leads the Crown of Ember. Your answer?', 'win');
    setHint('✓ Your 1 of Tide topples the Crown — hover any card to preview its trick.');
  } else if (kind === 'win') {
    state.oppLife = 0;
    state.playerPlayed = cardById('star-7');
    state.oppPlayed = cardById('leaf-9');
    refresh(false);
    setBanner('🏮 Victory — the harbour lights are yours.', 'win');
    showOverlay(endOverlayHtml(true, state));
    document.getElementById('again-btn').addEventListener('click', newGame);
  } else if (kind === 'lose') {
    state.playerLife = 0;
    state.playerTricks = 3;
    state.oppTricks = 6;
    state.playerLanterns = 3;
    state.oppLanterns = 6;
    state.playerPlayed = cardById('tide-6');
    state.oppPlayed = cardById('star-8');
    refresh(false);
    setBanner('🌑 Defeat — the Warden keeps the lights.', 'lose');
    showOverlay(endOverlayHtml(false, state));
    document.getElementById('again-btn').addEventListener('click', newGame);
  } else {
    state.phase = 'title';
    refresh(false);
    setBanner('Light the lanterns. Empty the Warden\'s heart.');
    showOverlay(titleOverlayHtml());
    document.getElementById('start-btn').addEventListener('click', newGame);
  }
}

// ---------- input ----------
document.addEventListener('keydown', (event) => {
  if (event.key === 'm' || event.key === 'M') {
    toggleMute();
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    if (state.phase === 'title' || state.phase === 'ended') {
      event.preventDefault();
      newGame();
    }
    return;
  }
  const index = Number(event.key) - 1;
  if (state.phase === 'player-turn' && index >= 0 && index < state.playerHand.length) {
    sortHand(state.playerHand);
    playPlayerCard(state.playerHand[index]);
  }
});

function toggleMute() {
  setMuted(!isMuted());
  document.getElementById('mute-btn').textContent = isMuted() ? '♪ Sound off' : '♪ Sound on';
}
document.getElementById('mute-btn').addEventListener('click', toggleMute);

if (shot) {
  stageShot(shot);
} else {
  state.deck = shuffle(buildDeck(), rng);
  drawCards(state.playerHand, HAND_SIZE);
  drawCards(state.oppHand, HAND_SIZE);
  state.deck = state.deck.slice(0, 24);
  refresh(false);
  setBanner('Light the lanterns. Empty the Warden\'s heart.');
  showOverlay(titleOverlayHtml());
  document.getElementById('start-btn').addEventListener('click', newGame);
}
