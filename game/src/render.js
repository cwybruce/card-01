// render.js — DOM rendering for Tidebound Lanterns: card faces, hands, life bars,
// lantern rows, overlays and damage floaters. It reads state, never owns it.

import { SUITS } from './cards.js';
import { START_LIFE } from './rules.js';

const $ = (id) => document.getElementById(id);

export function cardElement(card, options = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement(options.button ? 'button' : 'div');
  el.className = `card suit-${card.suit}${options.small ? ' card-small' : ''}${options.played ? ' card-played' : ''}`;
  if (options.button) el.type = 'button';
  el.dataset.cardId = card.id;
  el.setAttribute('aria-label', card.label);
  const pips = suit.glyph.repeat(Math.min(card.value, 5));
  el.innerHTML = `
    <span class="card-corner tl"><b>${card.value}</b><i>${suit.glyph}</i></span>
    <span class="card-suit-name">${suit.name}</span>
    <span class="card-glyph" aria-hidden="true">${suit.glyph}</span>
    <span class="card-value">${card.value}</span>
    <span class="card-pips" aria-hidden="true">${pips}</span>
    <span class="card-title">${card.title}</span>
    <span class="card-corner br"><b>${card.value}</b><i>${suit.glyph}</i></span>`;
  if (card.value === 1) el.classList.add('card-undertow');
  if (card.value === 9) el.classList.add('card-crown');
  if (card.suit === 'star') el.classList.add('card-star');
  return el;
}

export function renderHand(container, hand, options = {}) {
  container.innerHTML = '';
  hand.forEach((card, index) => {
    const el = cardElement(card, { small: options.small, button: options.interactive });
    el.style.setProperty('--tilt', `${(index - (hand.length - 1) / 2) * 2.2}deg`);
    el.style.setProperty('--lift', `${Math.abs(index - (hand.length - 1) / 2) * 3}px`);
    el.style.animationDelay = `${index * 70}ms`;
    if (options.interactive) {
      el.addEventListener('click', () => options.onPlay(card));
      el.addEventListener('mouseenter', () => options.onHover(card));
      el.addEventListener('focus', () => options.onHover(card));
      const key = document.createElement('span');
      key.className = 'card-key';
      key.textContent = String(index + 1);
      el.appendChild(key);
    }
    container.appendChild(el);
  });
  if (hand.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'hand-empty';
    empty.textContent = 'no cards left';
    container.appendChild(empty);
  }
}

function lanternRow(count) {
  let html = '';
  for (let i = 0; i < 8; i++) {
    html += `<span class="lantern${i < count ? ' lit' : ''}">✦</span>`;
  }
  return html;
}

export function renderPanels(state) {
  $('opp-life').textContent = String(Math.max(0, state.oppLife));
  $('player-life').textContent = String(Math.max(0, state.playerLife));
  $('opp-life-fill').style.width = `${Math.max(0, (state.oppLife / START_LIFE) * 100)}%`;
  $('player-life-fill').style.width = `${Math.max(0, (state.playerLife / START_LIFE) * 100)}%`;
  $('opp-lanterns').innerHTML = lanternRow(state.oppLanterns);
  $('player-lanterns').innerHTML = lanternRow(state.playerLanterns);
  $('deck-count').textContent = `Deck ${state.deck.length} · tricks won ${state.playerTricks}–${state.oppTricks}`;
  $('trick-count').textContent = state.streak > 1
    ? `Trick ${state.trick} · Kindle ×${state.streak}`
    : `Trick ${state.trick}`;
}

export function renderPlayed(state) {
  const oppSlot = $('opp-played');
  const playerSlot = $('player-played');
  oppSlot.innerHTML = '';
  playerSlot.innerHTML = '';
  if (state.oppPlayed) oppSlot.appendChild(cardElement(state.oppPlayed, { played: true }));
  else oppSlot.innerHTML = '<div class="slot-empty">?</div>';
  if (state.playerPlayed) playerSlot.appendChild(cardElement(state.playerPlayed, { played: true }));
  else playerSlot.innerHTML = '<div class="slot-empty">?</div>';
}

export function setBanner(text, mood = '') {
  const banner = $('trick-banner');
  banner.textContent = text;
  banner.className = mood ? `mood-${mood}` : '';
}

export function setHint(text) {
  $('hint-line').textContent = text;
}

export function spawnFloater(text, side, kind) {
  const layer = $('floaters');
  const el = document.createElement('div');
  el.className = `floater floater-${side} floater-${kind}`;
  el.textContent = text;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

export function showOverlay(html) {
  $('overlay-card').innerHTML = html;
  $('overlay').classList.add('visible');
}

export function hideOverlay() {
  $('overlay').classList.remove('visible');
}

export function titleOverlayHtml() {
  return `
    <div class="overlay-kicker">A TRICK-TAKING CARD DUEL</div>
    <h1>Tidebound<br>Lanterns</h1>
    <p class="overlay-lede">The Warden keeps the harbour lights. Win tricks, light your
    lanterns, and empty the Warden's heart — <b>♥ ${START_LIFE}</b> — before yours goes dark.
    Both hands lie open on the table: every decision can be read, and countered.</p>
    <div class="howto">
      <div><span class="suit-ember">▲ Ember</span> burns <span class="suit-leaf">✿ Leaf</span></div>
      <div><span class="suit-leaf">✿ Leaf</span> drinks <span class="suit-tide">≋ Tide</span></div>
      <div><span class="suit-tide">≋ Tide</span> douses <span class="suit-ember">▲ Ember</span></div>
      <div><span class="suit-star">★ Star</span> trumps every suit</div>
      <div><b>1</b> topples <b>9</b> · a winning <b>9</b> heals ♥2</div>
      <div>Match a value to <b>clash</b>: both hearts take ♥2</div>
      <div>Win tricks in a row to <b>Kindle</b>: +1 damage each streak</div>
    </div>
    <button id="start-btn" class="big-btn" type="button">▶ &nbsp;Deal the cards</button>
    <p class="overlay-foot">Mouse or keys 1–6 to play · hover previews the trick · M mutes</p>`;
}

export function endOverlayHtml(won, state) {
  const headline = won ? '🏮 The harbour is yours' : '🌑 The lanterns go dark';
  const lede = won
    ? 'The Warden bows, and every lantern on the pier lights at once. The tide keeps your name tonight.'
    : 'The Warden gathers the cards in silence. Somewhere below, the tide is already dealing again.';
  return `
    <div class="overlay-kicker">${won ? 'VICTORY' : 'DEFEAT'}</div>
    <h1 class="${won ? 'win-title' : 'lose-title'}">${headline}</h1>
    <p class="overlay-lede">${lede}</p>
    <div class="end-stats">
      <div><b>${state.playerTricks}–${state.oppTricks}</b><span>tricks won</span></div>
      <div><b>${Math.max(0, state.playerLife)} ♥ ${Math.max(0, state.oppLife)}</b><span>hearts left</span></div>
      <div><b>×${state.bestStreak}</b><span>best Kindle streak</span></div>
      <div><b>${state.damageDealt}</b><span>damage dealt</span></div>
    </div>
    <button id="again-btn" class="big-btn" type="button">↻ &nbsp;Play again</button>
    <p class="overlay-foot">Press Enter for a rematch — a fresh shuffle every time.</p>`;
}
