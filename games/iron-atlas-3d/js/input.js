// Keyboard, mouse (pointer lock with drag fallback) and touch input.
// Discrete actions go to the handlers in `on`; held state lives in the returned object.
import { renderer } from './engine.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createInput(G, on) {
  const I = { keys: {}, touch: { x: 0, y: 0 }, firing: false, aiming: false, tUp: false, tDown: false, locked: false, dragLook: false };
  const coarse = I.coarse = matchMedia('(pointer: coarse)').matches;
  let lastX = null, lastY = null;
  const cv = renderer.domElement;
  const blocked = () => G.paused || G.ended;

  const onKey = e => {
    const k = e.key.toLowerCase(); I.keys[k] = e.type === 'keydown';
    if (e.type !== 'keydown') return;
    if (/^arrow| /.test(k)) e.preventDefault();
    if (k === 'escape' && !I.locked) on.pause();
    if (blocked() || e.repeat) return;
    if (k === 'r') on.reload();
    if (k.length === 1 && '1234'.includes(k)) on.call(+k - 1);
    if (k === 'e') on.use();
    if (k === 'q') on.rocket();
    if (k === 'f') I.firing = true;
    if (k === ' ') on.jump();
    if (k === 'c') on.crouch();
    if (k === 'x') on.swap();
    if (k === 'v') on.cam();
    if (k === 'g') on.gear();
    if (k === 't') on.throwIt();
    if (k === 'b') on.cycleThrow();
    if (k === 'h') on.heal();
  };
  const onKeyUp = e => { const k = e.key.toLowerCase(); I.keys[k] = false; if (k === 'f') I.firing = false; };
  const onDown = e => {
    if (blocked() || e.pointerType === 'touch') return;
    if (!I.locked && !I.dragLook) {
      try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { I.dragLook = true; }); } catch (err) { I.dragLook = true; }
    }
    if (e.button === 2) I.aiming = true; else I.firing = true;
    lastX = e.clientX; lastY = e.clientY;
  };
  const onUp = e => { if (e.pointerType === 'touch') return; if (e.button === 2) I.aiming = false; else I.firing = false; lastX = null; };
  const onMove = e => {
    if (G.paused || e.pointerType === 'touch') return;
    let dx = 0, dy = 0;
    if (I.locked) { dx = e.movementX; dy = e.movementY; }
    else if (I.dragLook && lastX != null) { dx = e.clientX - lastX; dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; }
    if (dx || dy) G.look(dx, dy, 0.0024);
  };
  const onWheel = e => { if (!blocked() && Math.abs(e.deltaY) > 2) on.swap(); };
  const onLock = () => { I.locked = document.pointerLockElement === cv; $('hHint').hidden = I.locked || coarse; if (!I.locked && !G.paused && !G.ended && !I.dragLook) on.pause(); };
  const onLockErr = () => { I.dragLook = true; $('hHint').textContent = 'Drag to aim · hold the mouse button or F to fire'; };
  const noMenu = e => e.preventDefault();
  addEventListener('keydown', onKey); addEventListener('keyup', onKeyUp);
  cv.addEventListener('pointerdown', onDown); addEventListener('pointerup', onUp); addEventListener('pointermove', onMove);
  cv.addEventListener('wheel', onWheel, { passive: true });
  document.addEventListener('pointerlockchange', onLock); document.addEventListener('pointerlockerror', onLockErr);
  cv.addEventListener('contextmenu', noMenu);
  $('hHint').hidden = coarse;
  $('hHint').textContent = 'Click to aim · WASD move · Shift sprint · Space jump · C crouch · X swap weapon · R reload · T throw · B pick throwable · H heal · E vehicles · V camera · 1–4 call-ins';
  const hintT = setTimeout(() => { $('hHint').hidden = true; }, 10000);

  // ---- touch ----
  const tUI = $('touch'); tUI.hidden = !coarse;
  let joyId = null, joyO = null, lookId = null, lookP = null;
  const press = a => {
    if (a === 'fire') I.firing = true; if (a === 'aim') I.aiming = !I.aiming; if (a === 'reload') on.reload(); if (a === 'use') on.use();
    if (a === 'up') I.tUp = true; if (a === 'down') I.tDown = true; if (a === 'rocket') on.rocket();
    if (a === 'jump') on.jump(); if (a === 'crouch') on.crouch(); if (a === 'swap') on.swap(); if (a === 'cam') on.cam(); if (a === 'gear') on.gear();
    if (a === 'throw') on.throwIt(); if (a === 'cyc') on.cycleThrow(); if (a === 'heal') on.heal();
  };
  const tStart = e => {
    for (const t of e.changedTouches) {
      const el = t.target.closest?.('[data-t]');
      if (el) { if (!blocked()) press(el.dataset.t); continue; }
      if (t.clientX < innerWidth * 0.42 && joyId == null) { joyId = t.identifier; joyO = { x: t.clientX, y: t.clientY }; $('joy').style.cssText = `display:block;left:${t.clientX - 60}px;top:${t.clientY - 60}px`; }
      else if (lookId == null) { lookId = t.identifier; lookP = { x: t.clientX, y: t.clientY }; }
    }
    e.preventDefault();
  };
  const tMove = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) { I.touch.x = clamp((t.clientX - joyO.x) / 50, -1, 1); I.touch.y = clamp((t.clientY - joyO.y) / 50, -1, 1); $('knob').style.transform = `translate(${I.touch.x * 36}px,${I.touch.y * 36}px)`; }
      if (t.identifier === lookId) { G.look(t.clientX - lookP.x, t.clientY - lookP.y, 0.0055); lookP = { x: t.clientX, y: t.clientY }; }
    }
    e.preventDefault();
  };
  const tEnd = e => {
    for (const t of e.changedTouches) {
      const a = t.target.closest?.('[data-t]')?.dataset.t;
      if (a === 'fire') I.firing = false; if (a === 'up') I.tUp = false; if (a === 'down') I.tDown = false;
      if (t.identifier === joyId) { joyId = null; I.touch.x = I.touch.y = 0; $('joy').style.display = 'none'; $('knob').style.transform = ''; }
      if (t.identifier === lookId) lookId = null;
    }
  };
  if (coarse) { tUI.addEventListener('touchstart', tStart, { passive: false }); tUI.addEventListener('touchmove', tMove, { passive: false }); tUI.addEventListener('touchend', tEnd); tUI.addEventListener('touchcancel', tEnd); }

  I.release = () => { I.firing = false; I.aiming = false; I.tUp = I.tDown = false; };
  I.dispose = () => {
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKeyUp);
    cv.removeEventListener('pointerdown', onDown); removeEventListener('pointerup', onUp); removeEventListener('pointermove', onMove);
    cv.removeEventListener('wheel', onWheel);
    document.removeEventListener('pointerlockchange', onLock); document.removeEventListener('pointerlockerror', onLockErr);
    cv.removeEventListener('contextmenu', noMenu);
    if (coarse) { tUI.removeEventListener('touchstart', tStart); tUI.removeEventListener('touchmove', tMove); tUI.removeEventListener('touchend', tEnd); tUI.removeEventListener('touchcancel', tEnd); }
    clearTimeout(hintT);
    if (document.pointerLockElement) document.exitPointerLock();
  };
  return I;
}
