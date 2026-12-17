// =====================================================================
// probe_fruta.js — sonda de diagnóstico: teleporta para a arvore (2,18)
// na vila e imprime camera, heroi, sprite da arvore e geometria do canvas.
// Uso: node tools/probe_fruta.js [url]
// =====================================================================
"use strict";
const { spawn } = require("child_process");
const PORT = 9338;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const perfil = require("path").join(process.env.TEMP || ".", "cdp-perfil-probe");
  const chrome = spawn("C:\\Users\\Ricardo\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe", [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check",
    "--mute-audio", `--remote-debugging-port=${PORT}`, "--window-size=960,540",
    "--user-data-dir=" + perfil, "--autoplay-policy=no-user-gesture-required", "about:blank",
  ], { stdio: "ignore" });

  let alvos = null;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); alvos = await r.json(); if (alvos.length) break; } catch (e) {}
  }
  const pagina = alvos.find((t) => t.type === "page") || alvos[0];
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  let seq = 0; const pendentes = new Map();
  const enviar = (metodo, params = {}) => new Promise((res, rej) => {
    const id = ++seq; pendentes.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method: metodo, params }));
  });
  ws.onmessage = (ev) => {
    const m = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
    if (m.id && pendentes.has(m.id)) { const p = pendentes.get(m.id); pendentes.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  await enviar("Runtime.enable"); await enviar("Page.enable");
  const evalJs = async (expr) => {
    const r = await enviar("Runtime.evaluate", { expression: expr, returnByValue: true });
    if (r.exceptionDetails) return "EXC: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result ? r.result.value : undefined;
  };
  const tecla = async (key, code, vk) => {
    await enviar("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(90);
    await enviar("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  };

  await enviar("Page.navigate", { url: process.argv[2] || "http://localhost:8000/jogo.html" });
  await sleep(5000);
  await tecla("Enter", "Enter", 13); await sleep(1500);
  for (let i = 0; i < 8; i++) { await tecla("z", "KeyZ", 90); await sleep(650); }
  await sleep(1500);

  console.log("== estado apos intro ==");
  console.log(await evalJs(`(function(){
    try {
      var s = window.game.scene.getScene("Mundo");
      var cam = s.cameras.main;
      var b = cam.bounds || null;
      var keys = Object.keys(s).filter(function(k){ return /hero|player|jogador|sprite/i.test(k); });
      return JSON.stringify({ ativa: s.scene.isActive(), tx: s.tx, ty: s.ty, dir: s.dir, camX: cam.scrollX, camY: cam.scrollY,
        camW: cam.width, camH: cam.height, bounds: b ? [b.x, b.y, b.width, b.height] : "sem-bounds",
        keys: keys });
    } catch (e) { return "EXC2: " + e.message; }
  })()`));

  await evalJs(`(function(){
    AUR.Estado.jogador.mapa = "vila"; AUR.Estado.jogador.x = 2; AUR.Estado.jogador.y = 17; AUR.Estado.jogador.dir = "down";
    AUR.guardar(); window.game.scene.getScene("Mundo").scene.restart(); return "ok";
  })()`);
  await sleep(1500);

  console.log("== estado apos teleporte (2,17) cara baixo ==");
  console.log(await evalJs(`(function(){
    try {
      var s = window.game.scene.getScene("Mundo");
      var cam = s.cameras.main;
      var b = cam.bounds || null;
      var sp = s.frutaisSprites["vila:2,18"];
      var h = s.jogador || null;
      var c = document.querySelector("canvas");
      var r = c.getBoundingClientRect();
      return JSON.stringify({
        ativa: s.scene.isActive(), tx: s.tx, ty: s.ty, dir: s.dir,
        camX: cam.scrollX, camY: cam.scrollY, camZoom: cam.zoom,
        bounds: b ? [b.x, b.y, b.width, b.height] : "sem-bounds",
        heroi: h ? { x: h.x, y: h.y, visible: h.visible } : "nao-encontrado",
        arvore: sp ? { x: sp.x, y: sp.y, frame: sp.frame.name, visible: sp.visible, alpha: sp.alpha } : "sem-sprite",
        canvas: { w: c.width, h: c.height, cssW: Math.round(r.width), cssH: Math.round(r.height), left: Math.round(r.left), top: Math.round(r.top) },
        dpr: window.devicePixelRatio, innerW: window.innerWidth, innerH: window.innerHeight
      });
    } catch (e) { return "EXC2: " + e.message; }
  })()`));

  ws.close(); chrome.kill(); process.exit(0);
}
main().catch((e) => { console.error("ERRO:", e && e.message ? e.message : e); process.exit(1); });