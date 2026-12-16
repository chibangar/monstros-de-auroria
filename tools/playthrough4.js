// =====================================================================
// playthrough4.js — teste visual dos NPCs com sprites proprios (npcs.png).
// Fluxo: titulo -> intro -> vila (spawn 15,2; Menina Lia visivel em 12,8)
//        -> Down x17 + Left x4 ate (11,19) [Velho Marés em 10,19, ao lado]
//        -> teleporte para a estrada (14,13) [Guarda Pedro em 14,12, frente]
// Capturas: pt4_vila_spawn, pt4_velho_mares, pt4_guarda_pedro
// Uso: node tools/playthrough4.js [url]
// =====================================================================
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME = "C:\\Users\\Ricardo\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe";
const URL_TESTE = process.argv[2] || "http://localhost:8000/jogo.html";
const PREFIXO = path.join(__dirname, "pt4");
const PORT = 9337;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function obteralvos() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  return res.json();
}

async function main() {
  const perfil = path.join(process.env.TEMP || ".", "cdp-perfil-play4");
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check",
    "--mute-audio",
    `--remote-debugging-port=${PORT}`, "--window-size=960,540",
    "--user-data-dir=" + perfil, "--autoplay-policy=no-user-gesture-required",
    "about:blank",
  ], { stdio: "ignore" });

  let alvos = null;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try { alvos = await obteralvos(); if (alvos && alvos.length) break; } catch (e) {}
  }
  if (!alvos || !alvos.length) { console.error("FALHOU: Chrome CDP nao respondeu"); chrome.kill(); process.exit(1); }
  const pagina = alvos.find((t) => t.type === "page") || alvos[0];
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);

  let seq = 0;
  const pendentes = new Map();
  const erros = [];
  const logs = [];
  const enviar = (metodo, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pendentes.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method: metodo, params }));
  });

  ws.onmessage = (ev) => {
    const msg = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
    if (msg.id && pendentes.has(msg.id)) {
      const p = pendentes.get(msg.id);
      pendentes.delete(msg.id);
      msg.error ? p.rej(new Error(JSON.stringify(msg.error))) : p.res(msg.result);
    } else if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params.exceptionDetails || {};
      erros.push("EXCECAO: " + ((d.exception && (d.exception.description || d.exception.value)) || d.text || "?") +
        " @" + (d.url || "?").split("/").pop() + ":" + (d.lineNumber || "?"));
    } else if (msg.method === "Runtime.consoleAPICalled") {
      const txt = (msg.params.args || []).map((a) => a.value !== undefined ? a.value : (a.description || a.type)).join(" ");
      logs.push(msg.params.type + ": " + txt);
      if (msg.params.type === "error") erros.push("CONSOLE: " + txt);
    } else if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
      const t = msg.params.entry.text + " " + (msg.params.entry.url || "");
      if (!t.includes("favicon")) erros.push("LOG: " + t);
    }
  };

  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  await enviar("Runtime.enable");
  await enviar("Log.enable");
  await enviar("Page.enable");

  let nshot = 0;
  const shot = async (nome) => {
    const r = await enviar("Page.captureScreenshot", { format: "png" });
    const f = `${PREFIXO}_${String(++nshot).padStart(2, "0")}_${nome}.png`;
    fs.writeFileSync(f, Buffer.from(r.data, "base64"));
    console.log("SHOT " + path.basename(f));
  };
  const evalJs = async (expr) => {
    const r = await enviar("Runtime.evaluate", { expression: expr, returnByValue: true });
    return r.result ? r.result.value : undefined;
  };
  const tecla = async (key, code, vk, seg = 0.1) => {
    await enviar("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(seg * 1000);
    await enviar("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  };
  const passo = async (dir) => {
    const c = { Up: ["ArrowUp", 38], Down: ["ArrowDown", 40], Left: ["ArrowLeft", 37], Right: ["ArrowRight", 39] }[dir];
    await tecla(c[0], c[0], c[1], 0.1);
    await sleep(320);
  };
  const z = async (espera = 700) => { await tecla("z", "KeyZ", 90); await sleep(espera); };

  console.log("== 1. TITULO -> INTRO -> VILA ==");
  await enviar("Page.navigate", { url: URL_TESTE });
  await sleep(5000);
  await tecla("Enter", "Enter", 13); await sleep(1500);
  for (let i = 0; i < 8; i++) await z(650);
  await sleep(1500);
  console.log("POS:", await evalJs(`JSON.stringify(AUR.Estado.jogador)`));
  await shot("vila_spawn"); // Menina Lia (12,8) deve estar visivel

  console.log("== 2. VILA: DESCER ATE AO VELHO MARES (10,19) ==");
  for (let i = 0; i < 17; i++) await passo("Down");  // (15,2) -> (15,19)
  for (let i = 0; i < 4; i++) await passo("Left");   // (15,19) -> (11,19)
  console.log("POS:", await evalJs(`JSON.stringify(AUR.Estado.jogador)`));
  await sleep(400);
  await shot("velho_mares"); // Velho Marés ao lado (10,19), de frente

  console.log("== 3. TELEPORTE ESTRADA: GUARDA PEDRO (14,12) ==");
  console.log("TELEPORTE:", await evalJs(`(function(){
    try {
      AUR.Estado.jogador.x = 14;
      AUR.Estado.jogador.y = 13;
      AUR.Estado.jogador.dir = "up";
      AUR.Estado.jogador.mapa = "estrada";
      var s = window.game.scene.getScene("Mundo");
      s.scene.restart({ mapa: "estrada" });
      return "ok";
    } catch (e) { return "ERR " + e.message; }
  })()`));
  await sleep(2000);
  await shot("guarda_pedro"); // Guarda Pedro (14,12) de frente, logo acima

  // Diagnostico: estado real dos sprites e da camara
  console.log("DIAG:", await evalJs(`(function(){
    try {
      var s = window.game.scene.getScene("Mundo");
      var j = s.jogador;
      var npcs = s.children.list.filter(function(o){ return o.texture && o.texture.key === "npcs"; });
      return JSON.stringify({
        jogador: { x: j.x, y: j.y, tx: s.tx, ty: s.ty, visible: j.visible,
                   frame: j.frame ? j.frame.name : null, tex: j.texture.key,
                   alpha: j.alpha, depth: j.depth },
        camera: { scrollX: Math.round(s.cameras.main.scrollX), scrollY: Math.round(s.cameras.main.scrollY) },
        npcs: npcs.map(function(n){ return { frame: n.frame ? n.frame.name : null, x: n.x, y: n.y, visible: n.visible }; })
      });
    } catch (e) { return "ERR " + e.message; }
  })()`));

  console.log("ERROS(" + erros.length + "):");
  [...new Set(erros)].slice(0, 25).forEach((e) => console.log("  " + e));

  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch((e) => { console.error("FALHOU O TESTE:", e && e.message ? e.message : e); process.exit(1); });