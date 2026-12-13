// Minimal CDP driver for headless Chrome: navigate, evaluate, screenshot, console.
// No dependencies (Node 22 global WebSocket).
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = '/usr/bin/google-chrome';
const PORT = 9333 + Math.floor(Math.random() * 200);

export function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

export async function launch({ width = 1280, height = 800, mobile = false } = {}) {
  const args = [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--no-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-extensions',
    `--window-size=${width},${height}`,
    '--user-data-dir=/tmp/chrome-prof-' + PORT,
    'about:blank',
  ];
  const proc = spawn(CHROME, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let wsUrl = null;
  for (let i = 0; i < 100; i++) {
    await sleep(150);
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      const j = await r.json();
      if (j.webSocketDebuggerUrl) { wsUrl = j.webSocketDebuggerUrl; break; }
    } catch { }
  }
  if (!wsUrl) { proc.kill('SIGKILL'); throw new Error('chrome did not start'); }
  // browser-level ws
  const bws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { bws.onopen = res; bws.onerror = rej; });
  let msgId = 0; const pending = new Map();
  bws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const id = ++msgId;
    pending.set(id, (m) => m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result));
    bws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  const logs = [];
  const errors = [];
  bws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Runtime.consoleAPICalled') {
      const txt = (m.params.args || []).map(a => a.value !== undefined ? a.value : (a.description || a.type)).join(' ');
      logs.push(m.params.type + ': ' + txt);
      if (m.params.type === 'error') errors.push(txt);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push('EXCEPTION ' + (d.exception?.description || d.text));
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('LOG ' + m.params.entry.text);
  });
  await s('Runtime.enable'); await s('Page.enable'); await s('Log.enable');
  // screencast keeps the compositor producing frames in headless (rAF needs real frames)
  bws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Page.screencastFrame' && m.sessionId) {
      send('Page.screencastFrameAck', { sessionId: m.params.sessionId }, m.sessionId).catch(() => { });
    }
  });
  const startFrames = async () => {
    await s('Page.startScreencast', { format: 'jpeg', quality: 20, maxWidth: 320, maxHeight: 200, everyNthFrame: 1 });
  };
  const stopFrames = async () => { try { await s('Page.stopScreencast'); } catch { } };
  if (mobile) {
    await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
    await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  } else {
    await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }
  const api = {
    async goto(url, waitMs = 1200) {
      await s('Page.navigate', { url });
      await sleep(waitMs);
    },
    async eval(expr) {
      const r = await s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, allowUnsafeEvalBlockedByCSP: true });
      if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    /* يدقّ إطار حقيقي (headless مابيرسمش غير لما حد يطلب صورة) */
    async tick(times = 1, gapMs = 0) {
      for (let i = 0; i < times; i++) {
        await s('Page.captureScreenshot', { format: 'jpeg', quality: 1, clip: { x: 0, y: 0, width: 8, height: 8, scale: 1 } });
        if (gapMs) await sleep(gapMs);
      }
    },
    async shot(path) {
      const r = await s('Page.captureScreenshot', { format: 'png' });
      writeFileSync(path, Buffer.from(r.data, 'base64'));
      return path;
    },
    async key(key, code, keyCode) {
      await s('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
      await s('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
    },
    async touch(x, y, type = 'touchStart') {
      await s('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    },
    async tap(x, y) {
      await s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await sleep(60);
      await s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
    logs, errors, startFrames, stopFrames,
    async close() { try { await send('Target.closeTarget', { targetId }); } catch { } proc.kill('SIGKILL'); },
  };
  return api;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.argv[2];
  const b = await launch();
  await b.goto(url, 2000);
  console.log(JSON.stringify({ logs: b.logs.slice(0, 20), errors: b.errors.slice(0, 10) }, null, 1));
  await b.close();
}
