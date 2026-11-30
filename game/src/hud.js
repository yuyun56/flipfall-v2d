// The HUD's one job: read the game's state and paint the DOM overlay — mission card, compass,
// clock, hotbar, hints, toasts and the two cards. It never changes the game.

import { BLOCK, HOTBAR } from './blocks.js';
import { timeName } from './atmosphere.js';
import { compassBearing, distanceToTarget, objectiveText, remaining, runScore } from './missions.js';

const $ = (id) => document.getElementById(id);

export function createHud(game, input) {
  const objective = $('objective');
  const countN = $('count-n');
  const pips = { ember: $('pip-ember'), tide: $('pip-tide'), dusk: $('pip-dusk') };
  const mark = $('compass-mark');
  const distLabel = $('compass-dist');
  const nameLabel = $('compass-name');
  const clockTime = $('clock-time');
  const clockDay = $('clock-day');
  const toast = $('toast');
  const hint = $('hint');
  const banner = $('banner');
  const flashEl = $('flash');
  const controls = $('controls');
  const crosshair = $('crosshair');
  const flipbtn = $('flipbtn');
  const cardComplete = $('card-complete');
  const cardPause = $('card-pause');
  const scoreTotal = $('score-total');
  const scoreRows = $('score-rows');
  const slots = [...document.querySelectorAll('.slot')];

  for (const slot of slots) {
    const blockId = Number(slot.querySelector('.swatch').dataset.block);
    const def = BLOCK[blockId];
    slot.querySelector('.swatch').style.background = `linear-gradient(160deg, ${def.top}, ${def.side})`;
  }

  let lastObjective = '';
  let lastCount = -1;
  let lastClock = '';
  let lastDay = '';
  let lastToast = '';
  let flashLevel = -1;
  let lastScoreText = '';
  let hintText = '';
  let hintUntil = 0;

  function showHint(text, seconds) {
    hintText = text;
    hintUntil = performance.now() / 1000 + seconds;
    hint.innerHTML = text;
    hint.classList.add('show');
  }

  function setScoreCard() {
    const score = game.score ?? runScore(game);
    const text = `${score.total}`;
    if (text === lastScoreText) return;
    lastScoreText = text;
    scoreTotal.innerHTML = `${score.total}<small>POINTS</small>`;
    scoreRows.innerHTML = `
      <span>Crystals ${game.collected}/3</span><span>+${score.crystals}</span>
      <span>Time ${format(score.time)}</span><span>+${score.speed}</span>
      <span>Blocks cut (${game.mined})</span><span>+${score.blocks}</span>
      <span>Gravity flips (${game.flips})</span><span>+${score.flips}</span>
      <span class="big">${game.best !== null && game.best <= score.time ? 'Personal best' : 'First clear'}</span><span class="big">${game.best ? format(game.best) : format(score.time)}</span>
    `;
  }

  function update(dt) {
    const sky = game.sky;
    const p = game.player;

    const text = objectiveText(game);
    if (text !== lastObjective) {
      lastObjective = text;
      objective.textContent = text;
    }
    if (game.collected !== lastCount) {
      lastCount = game.collected;
      countN.textContent = String(game.collected);
      for (const crystal of game.crystals) {
        pips[crystal.id].className = `pip${crystal.taken ? ` on-${crystal.id}` : ''}`;
      }
    }

    const time = `${Math.floor(game.elapsed / 60)}:${String(Math.floor(game.elapsed) % 60).padStart(2, '0')}`;
    if (time !== lastClock) {
      lastClock = time;
      clockTime.textContent = time;
    }
    const day = timeName(sky.phase);
    if (day !== lastDay) {
      lastDay = day;
      clockDay.textContent = day;
    }

    const bearing = compassBearing(game);
    if (bearing === null) {
      mark.style.opacity = '0';
      distLabel.textContent = '—';
    } else {
      mark.style.opacity = '1';
      const clamped = Math.max(-1.1, Math.min(1.1, bearing));
      mark.style.left = `${50 + (clamped / Math.PI) * 92}%`;
      const target = remaining(game.crystals).length === 0 ? 'the gate' : (remaining(game.crystals)[0].name.replace(' Crystal', ''));
      nameLabel.textContent = target;
      distLabel.textContent = `${Math.round(distanceToTarget(game))}m`;
    }

    for (let i = 0; i < slots.length; i += 1) {
      slots[i].classList.toggle('sel', i === game.selected);
    }
    crosshair.classList.toggle('target', Boolean(game.cursorHit));

    const showToast = game.toastTimer > 0 && game.toastText;
    if (showToast && game.toastText !== lastToast) {
      lastToast = game.toastText;
      toast.textContent = game.toastText;
    }
    toast.classList.toggle('show', Boolean(showToast));
    if (!showToast) lastToast = '';

    const flash = Math.max(game.flash, p.shake * 0.7);
    if (Math.abs(flash - flashLevel) > 0.01) {
      flashLevel = flash;
      flashEl.style.opacity = String(Math.min(0.55, flash));
    }

    // first-minute guidance, driven by what the player has actually done
    const now = performance.now() / 1000;
    if (game.elapsed < 1.2) {
      banner.style.opacity = '1';
    } else if (game.elapsed > 4.5) {
      banner.style.opacity = '0';
    }
    if (game.elapsed > 6 && game.elapsed < 16 && game.mined === 0) {
      if (hintText !== 'mine') showHint('Hold <b>left click</b> to mine the block under the crosshair', 99);
      hintText = 'mine';
    } else if (game.elapsed > 18 && game.flips === 0 && game.elapsed < 40) {
      if (hintText !== 'flip') showHint('Press <b>F</b> to fall <b>up</b> — the sky isle hangs overhead', 99);
      hintText = 'flip';
    } else if (game.elapsed > 42 && game.collected === 0) {
      if (hintText !== 'crystal') showHint('Follow the <b>amber beacon</b> to the low isle shrine', 99);
      hintText = 'crystal';
    } else if (now > hintUntil && hint.classList.contains('show')) {
      hint.classList.remove('show');
      hintText = '';
    }

    controls.style.opacity = game.elapsed > 45 ? '0.35' : '1';

    cardComplete.classList.toggle('show', game.complete);
    cardPause.classList.toggle('show', game.mode === 'paused');
    if (game.complete) setScoreCard();
  }

  flipbtn.addEventListener('click', (event) => {
    event.stopPropagation();
    game.useFlip();
  });
  flipbtn.addEventListener('mousedown', (event) => event.stopPropagation());

  // Touch buttons drive the same flags the keyboard does.
  for (const btn of document.querySelectorAll('[data-touch]')) {
    const kind = btn.dataset.touch;
    const on = (event) => {
      event.preventDefault();
      btn.classList.add('on');
      if (kind === 'jump') input.touch.jump = true;
      if (kind === 'flip') game.useFlip();
      if (kind === 'mine') input.touch.mine = true;
      if (kind === 'place') input.touch.place = true;
      if (kind === 'fwd') input.touch.forward = 1;
      if (kind === 'back') input.touch.forward = -1;
      if (kind === 'left') input.touch.strafe = -1;
      if (kind === 'right') input.touch.strafe = 1;
    };
    const off = (event) => {
      event.preventDefault();
      btn.classList.remove('on');
      if (kind === 'jump') input.touch.jump = false;
      if (kind === 'mine') input.touch.mine = false;
      if (kind === 'place') input.touch.place = false;
      if (kind === 'fwd' || kind === 'back') input.touch.forward = 0;
      if (kind === 'left' || kind === 'right') input.touch.strafe = 0;
    };
    btn.addEventListener('touchstart', on, { passive: false });
    btn.addEventListener('touchend', off, { passive: false });
    btn.addEventListener('touchcancel', off, { passive: false });
  }

  return { update, showHint };
}

export function format(seconds) {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
}
