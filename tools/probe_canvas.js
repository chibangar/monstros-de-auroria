// probe_canvas.js — mede o rect real do canvas do Phaser (mapeamento ecrã)
"use strict";
const { spawn } = require("child_process");
const CHROME = "C:\\Users\\Ricardo\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe";
const URL_TESTE = process.argv[2] || "http://localhost:8000/jogo.html";
const PORT = 9338;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const perfil = require("path").join(process.env.TEMP || ".", "cdp-perfil-probe");
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check",
    "--mute-audio", `--remote-debugging-port=${PORT}`, "--window-size=960,540",
    "--user-data-dir=" + perfil, "about:blank",
  ], { stdio: "ignore" });
  let alvos = null;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); alvos = await r.json(); if (alvos && alvos.length) break; } catch (e) {}
  }
  const pagina = alvos.find((t) => t.type === "page") || alvos[0];
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  let seq = 0; const pendentes = new Map();
  const enviar = (m, p = {}) => new Promise((res, rej) => { const id = ++seq; pendentes.set(id, { res, rej }); ws.send(JSON.stringify({ id, method: m, params: p })); });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pendentes.has(msg.id)) { const p = pendentes.get(msg.id); pendentes.delete(msg.id); msg.error ? p.rej(new Error(JSON.stringify(msg.error))) : p.res(msg.result); }
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  await enviar("Runtime.enable");
  await enviar("Page.enable");
  await enviar("Page.navigate", { url: URL_TESTE });
  await sleep(6000);
  const r = await enviar("Runtime.evaluate", {
    expression: `JSON.stringify({
      rect: (function(){ var c = document.querySelector('canvas'); var b = c.getBoundingClientRect();
        return {x: b.x, y: b.y, w: b.width, h: b.height}; })(),
      internal: {w: window.game ? window.game.config.width : null, h: window.game ? window.game.config.height : null},
      dpr: window.devicePixelRatio, innerW: window.innerWidth, innerH: window.innerHeight
    })`,
    returnByValue: true
  });
  console.log("PROBE:", r.result.value);
  ws.close(); chrome.kill(); process.exit(0);
}
main().catch((e) => { console.error("FALHOU:", e.message); process.exit(1); });