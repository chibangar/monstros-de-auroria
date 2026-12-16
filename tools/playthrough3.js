// =====================================================================
// playthrough3.js — teste DETERMINISTA da batalha.
// Caminho calculado no mapa da Estrada Verde (spawn 9,44):
//   Up x9 -> (9,35); Left x3 -> pisa relva alta em (6,35).
//   Math.random forcado ~0 => encontro garantido no 1o passo de relva.
// Uso: node tools/playthrough3.js [url] [prefixo]
// =====================================================================
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME = "C:\\Users\\Ricardo\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe";
const URL_TESTE = process.argv[2] || "http://localhost:8000/jogo.html";
const PREFIXO = process.argv[3] || path.join(__dirname, "pt3");
const PORT = 9336;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function obteralvos() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  return res.json();
}

async function main() {
  const perfil = path.join(process.env.TEMP || ".", "cdp-perfil-play3");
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
    await sleep(320); // tween de passo = 190ms; margem para o seguinte
  };
  const z = async (espera = 700) => { await tecla("z", "KeyZ", 90); await sleep(espera); };

  console.log("== 1. TITULO -> INTRO -> INICIAL (rapido) ==");
  await enviar("Page.navigate", { url: URL_TESTE });
  await sleep(5000);
  await tecla("Enter", "Enter", 13); await sleep(1500);
  for (let i = 0; i < 8; i++) await z(650);   // 5 falas + escolha + confirmacao
  await sleep(1500);
  console.log("EQUIPA:", await evalJs(`JSON.stringify(AUR.Estado.equipa)`));

  console.log("== 2. VILA -> ESTRADA (norte) ==");
  await tecla("ArrowUp", "ArrowUp", 38, 4.5); // segurar: caminha ate saida norte
  await sleep(2200);
  await shot("estrada_spawn");
  console.log("POS:", await evalJs(`JSON.stringify(AUR.Estado.jogador)`));

  console.log("== 3. CAMINHO EXATO ATE RELVA (Up x9, Left x3) ==");
  // Forca o encontro pela TAXA (100%), nunca mexendo em Math.random
  // (UUIDs do Phaser dependem de Math.random — override global partiria a cena)
  await evalJs(`AUR.ENCONTROS.estrada.taxa = 1; 'taxa forcada'`);
  for (let i = 0; i < 9; i++) await passo("Up");
  await shot("perto_relva");
  await passo("Left"); await passo("Left");
  await shot("a_um_passo");
  console.log("== 4. PASSO NA RELVA ALTA (encontro garantido) ==");
  await passo("Left"); // pisa (6,35) = tallgrass
  await sleep(3000);   // flash + fade + cena de batalha
  await shot("batalha_ecra");

  console.log("== 5. BATALHA: menus e ataques ==");
  console.log("ESTADO BATALHA:", await evalJs(`(function(){ try { var e = AUR.Estado.equipa[0]; return JSON.stringify({id:e.id, nivel:e.nivel, xp:e.xp, ps:e.ps, psMax:e.psMax || e.ps_max || null}); } catch(err){ return 'ERR ' + err.message; } })()`));
  await z(900);            // abre Luta (ou confirma menu)
  await shot("batalha_luta");
  await z(900);            // escolhe 1o golpe
  await sleep(1200);
  await shot("batalha_ataque1");
  await z(1000); await z(1000); // avanca mensagens
  await shot("batalha_turno2");
  // mais alguns turnos: Z, Z, esperar
  for (let t = 0; t < 4; t++) {
    await z(800); await z(1400); await z(800);
  }
  await shot("batalha_avancado");
  console.log("EQUIPA DEPOIS:", await evalJs(`JSON.stringify(AUR.Estado.equipa)`));
  for (let t = 0; t < 6; t++) {
    await z(800); await z(1400);
  }
  await shot("batalha_final");
  console.log("EQUIPA FINAL:", await evalJs(`JSON.stringify(AUR.Estado.equipa)`));

  console.log("ERROS(" + erros.length + "):");
  [...new Set(erros)].slice(0, 25).forEach((e) => console.log("  " + e));
  console.log("ULTIMOS LOGS:");
  logs.slice(-14).forEach((l) => console.log("  " + l.slice(0, 220)));

  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch((e) => { console.error("FALHOU O TESTE:", e && e.message ? e.message : e); process.exit(1); });