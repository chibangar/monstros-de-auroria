// =====================================================================
// playthrough.js — teste jogável completo via Chrome headless + CDP.
// Percorre: titulo -> intro -> inicial -> vila -> estrada -> relva/batalha.
// Uso: node tools/playthrough.js [url] [prefixo]
// =====================================================================
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME = "C:\\Users\\Ricardo\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe";
const URL_TESTE = process.argv[2] || "http://localhost:8000/jogo.html";
const PREFIXO = process.argv[3] || path.join(__dirname, "pt");
const PORT = 9334;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function obteralvos() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  return res.json();
}

async function main() {
  const perfil = path.join(process.env.TEMP || ".", "cdp-perfil-play");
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
  const tecla = async (key, code, vk, seg = 0.12) => {
    await enviar("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(seg * 1000);
    await enviar("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  };
  const z = async (espera = 700) => { await tecla("z", "KeyZ", 90); await sleep(espera); };
  const anda = async (dir, seg) => {
    const c = { Up: ["ArrowUp", 38], Down: ["ArrowDown", 40], Left: ["ArrowLeft", 37], Right: ["ArrowRight", 39] }[dir];
    await tecla(c[0], c[0], c[1], seg);
  };

  console.log("== 1. TITULO ==");
  await enviar("Page.navigate", { url: URL_TESTE });
  await sleep(5000);
  console.log("AUR:", await evalJs(`(typeof AUR !== 'undefined') ? Object.keys(AUR).join(',') : 'FALTA'`));
  console.log("VALIDAR:", await evalJs(`(AUR.validarMapas) ? JSON.stringify(AUR.validarMapas()) : 'sem validador'`));
  await shot("titulo");

  console.log("== 2. INTRO ==");
  await tecla("Enter", "Enter", 13); await sleep(1800);
  await shot("intro_a");
  for (let i = 0; i < 8; i++) await z(800);
  await shot("intro_b");

  console.log("== 3. ESCOLHA DO INICIAL ==");
  await anda("Right", 0.15); await sleep(400);
  await z(1800);
  await shot("pos_escolha");

  console.log("== 4. VILA: interacoes ==");
  await anda("Up", 0.6); await sleep(300);
  await z(900);
  await shot("vila_interacao");
  for (let i = 0; i < 4; i++) await z(500);

  console.log("== 5. ESTRADA (norte) ==");
  await anda("Up", 4.0); await sleep(1500);
  await shot("estrada");

  console.log("== 6. RELVA ALTA: andar ate encontrar ==");
  const dirs = ["Up", "Up", "Left", "Right", "Down", "Up", "Left", "Up", "Right", "Up"];
  for (let volta = 0; volta < 4; volta++) {
    for (const d of dirs) {
      await anda(d, 0.3);
      await sleep(220);
    }
    await shot("relva_v" + volta);
  }

  console.log("== 7. SE HOUVER BATALHA: menus c/ Z ==");
  await z(900); await z(900); await z(1200);
  await shot("batalha_a");
  await z(900); await z(1500);
  await shot("batalha_b");
  for (let i = 0; i < 6; i++) await z(800);
  await shot("batalha_c");

  console.log("ERROS(" + erros.length + "):");
  [...new Set(erros)].slice(0, 25).forEach((e) => console.log("  " + e));
  console.log("ULTIMOS LOGS:");
  logs.slice(-10).forEach((l) => console.log("  " + l.slice(0, 200)));

  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch((e) => { console.error("FALHOU O TESTE:", e && e.message ? e.message : e); process.exit(1); });