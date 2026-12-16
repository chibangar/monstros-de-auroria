// =====================================================================
// cdp_test.js — testa o jogo local com Chrome headless via CDP.
// Uso: node tools/cdp_test.js [url] [prefixo_salida]
// Faz: erros de consola/excecoes, capturas de ecrã, teclas simuladas.
// =====================================================================
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME = "C:\\Users\\Ricardo\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe";
const URL_TESTE = process.argv[2] || "http://localhost:8000";
const PREFIXO = process.argv[3] || path.join(__dirname, "shot");
const PORT = 9333;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function obteralvos() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  return res.json();
}

async function main() {
  const perfil = path.join(process.env.TEMP || ".", "cdp-perfil-jogo");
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
        " @" + (d.url || "?") + ":" + (d.lineNumber || "?"));
    } else if (msg.method === "Runtime.consoleAPICalled") {
      const txt = (msg.params.args || []).map((a) => a.value !== undefined ? a.value : (a.description || a.type)).join(" ");
      logs.push(msg.params.type + ": " + txt);
      if (msg.params.type === "error") erros.push("CONSOLE: " + txt);
    } else if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
      erros.push("LOG: " + msg.params.entry.text + " " + (msg.params.entry.url || ""));
    }
  };

  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  await enviar("Runtime.enable");
  await enviar("Log.enable");
  await enviar("Page.enable");

  const shot = async (nome) => {
    const r = await enviar("Page.captureScreenshot", { format: "png" });
    const f = `${PREFIXO}_${nome}.png`;
    fs.writeFileSync(f, Buffer.from(r.data, "base64"));
    console.log("SHOT " + f);
  };
  const evalJs = async (expr) => {
    const r = await enviar("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: false });
    return r.result ? r.result.value : undefined;
  };
  const tecla = async (key, code, vk, seg = 0.12) => {
    await enviar("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(seg * 1000);
    await enviar("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  };

  await enviar("Page.navigate", { url: URL_TESTE });
  await sleep(5000); // preload + arranque

  console.log("ESTADO:", await evalJs(`(() => {
    const c = document.querySelector('canvas');
    return JSON.stringify({
      phaser: (typeof Phaser !== 'undefined') ? Phaser.VERSION : null,
      canvas: c ? (c.width + 'x' + c.height) : null,
      aur: (typeof AUR !== 'undefined') ? Object.keys(AUR).length + ' chaves' : null,
      erros_pagina: (window.__errs || []).length
    });
  })()`));
  await shot("1_titulo");

  // confirmar no titulo (Enter) -> deve ir para o Mundo
  await tecla("Enter", "Enter", 13);
  await sleep(2500);
  await shot("2_mundo");

  // andar: cima, esquerda, baixo, direita (passos em grelha)
  await tecla("ArrowUp", "ArrowUp", 38, 0.7);
  await sleep(500);
  await tecla("ArrowLeft", "ArrowLeft", 37, 1.2);
  await sleep(500);
  await shot("3_moveramundo");
  await tecla("ArrowDown", "ArrowDown", 40, 0.9); // 37=esq, 38=cima, 39=dir, 40=baixo
  await sleep(400);
  await tecla("ArrowRight", "ArrowRight", 39, 0.9);
  await sleep(600);
  await shot("4_mundo_final");

  console.log("ERROS(" + erros.length + "):");
  erros.slice(0, 20).forEach((e) => console.log("  " + e));
  console.log("ULTIMOS LOGS:");
  logs.slice(-6).forEach((l) => console.log("  " + l));

  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch((e) => { console.error("FALHOU O TESTE:", e && e.message ? e.message : e); process.exit(1); });