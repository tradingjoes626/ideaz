// Everything that talks to the Toss app lives here.
// Outside the Toss app (a normal browser) each call falls back quietly,
// so the same build can be previewed in any browser.
import {
  Analytics, Game, graniteEvent, SafeArea, Screen, Storage, User,
} from '@apps-in-toss/web-framework';

export const inToss = typeof window !== 'undefined' && !!window.ReactNativeWebView;

const STORE_KEYS = ['santaRallyDayEN', 'santaRallyMute'];
const cache = {};
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(undefined), ms))]);
const safe = (fn) => { try { const r = fn(); if (r && r.catch) r.catch(() => {}); return r; } catch (_) { return undefined; } };
const supported = (fn) => { try { return !fn.isSupported || fn.isSupported(); } catch (_) { return false; } };

// ---------- saved progress: Toss Storage first, browser storage as a fallback ----------
async function loadStore() {
  for (const k of STORE_KEYS) {
    try { const v = localStorage.getItem(k); if (v != null) cache[k] = v; } catch (_) {}
    if (inToss) {
      try { const v = await withTimeout(Storage.getItem(k), 1500); if (v != null) cache[k] = v; } catch (_) {}
    }
  }
}
const store = {
  get: (k) => (k in cache ? cache[k] : null),
  set: (k, v) => {
    cache[k] = String(v);
    try { localStorage.setItem(k, String(v)); } catch (_) {}
    if (inToss) safe(() => Storage.setItem(k, String(v)));
  },
};

// ---------- safe area ----------
function applyInsets(i) {
  if (!i) return;
  const r = document.documentElement.style;
  r.setProperty('--sat', `${i.top || 0}px`);
  r.setProperty('--sab', `${i.bottom || 0}px`);
  r.setProperty('--sal', `${i.left || 0}px`);
  r.setProperty('--sar', `${i.right || 0}px`);
}

// ---------- analytics ----------
function log(name, params = {}) {
  if (!inToss) return;
  safe(() => Analytics.log({ log_name: name, log_type: 'event', params }));
}

// ---------- leaderboard ----------
const lbSupported = () => inToss && supported(Game.openLeaderboard);
function openLeaderboard() {
  log('leaderboard_open');
  safe(() => Game.openLeaderboard());
}
function onFinish(pct, hits, dist) {
  log('game_finish', { pct: pct.toFixed(2), crashes: hits, km: (dist / 1000).toFixed(1) });
  if (!inToss || !supported(Game.setLeaderboardScore)) return;
  // Score = Santa Index gain in % over the 24 stages, as a decimal string (e.g. "12.34").
  const score = Math.max(0, pct).toFixed(2);
  safe(() => Game.setLeaderboardScore({ score }));
}

export async function initToss() {
  if (inToss) {
    document.documentElement.classList.add('toss');
    safe(() => { applyInsets(SafeArea.get()); SafeArea.subscribe({ onEvent: applyInsets }); });
    if (supported(Screen.setOrientation)) safe(() => Screen.setOrientation({ type: 'portrait' }));
    // Game login: the anonymous user key identifies the player in Toss game features.
    if (supported(User.getAnonymousKey)) safe(() => User.getAnonymousKey());
  }
  await loadStore();
  return { inToss, store, log, onFinish, attach };
}

// ---------- exit dialog, back button, leaderboard buttons ----------
function attach(game) {
  const exitOv = document.getElementById('exitOv');
  const openExit = () => {
    if (game && game.isPlaying()) game.pause();
    exitOv.classList.remove('hide');
  };
  const closeExit = () => exitOv.classList.add('hide');
  document.getElementById('exitStay').addEventListener('click', closeExit);
  document.getElementById('exitLeave').addEventListener('click', () => {
    log('exit');
    if (inToss) safe(() => Screen.close());
    else closeExit();
  });
  if (inToss) {
    safe(() => graniteEvent.addEventListener('backEvent', {
      onEvent: () => (exitOv.classList.contains('hide') ? openExit() : closeExit()),
    }));
  }
  if (lbSupported()) {
    for (const id of ['lbStart', 'lbEnd']) {
      const b = document.getElementById(id);
      b.hidden = false;
      b.addEventListener('click', openLeaderboard);
    }
  }
  log('app_open');
}
