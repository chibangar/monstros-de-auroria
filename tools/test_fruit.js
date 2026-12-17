// =====================================================================
// test_fruit.js — teste DETERMINISTA da colheita de frutas (Fase 1).
// Verifica: tiles frutal/frutal_vazio em tiles.json; celulas "F" dos
// mapas == interacoes "frutal"; colher com Z (mochila + flags.frutais);
// arvore fica vazia; nova tentativa e recusada; rebentagem apos
// FRUTA_REGEN_MS; e a colheita das 6 arvores (Vila Corala + Estrada Verde).
// Uso: node tools/test_fruit.js [url] [prefixo]
// =====================================================================
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME = "C:\\Users\\Ricardo\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe";
const URL_TESTE = process.argv[2] || "http://localhost:8000/jogo.html";
const PREFIXO = process.argv[3] || path.join(__dirname, "frutas");
const PORT = 9337;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function obteralvos() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  return res.json();
}

async function main() {
  const perfil = path.join(process.env.TEMP || ".", "cdp-perfil-fruta");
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
    if (r.exceptionDetails) erros.push("EVAL: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result ? r.result.value : undefined;
  };
  const tecla = async (key, code, vk, seg = 0.1) => {
    await enviar("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(seg * 1000);
    await enviar("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  };
  const z = async (espera = 700) => { await tecla("z", "KeyZ", 90); await sleep(espera); };

  // Teleporte: posicao vem de AUR.Estado.jogador; restart recria a cena Mundo
  const teleportar = async (mapa, x, y, dir) => {
    await evalJs(`(function(){
      AUR.Estado.jogador.mapa = ${JSON.stringify(mapa)};
      AUR.Estado.jogador.x = ${x};
      AUR.Estado.jogador.y = ${y};
      AUR.Estado.jogador.dir = ${JSON.stringify(dir)};
      AUR.guardar();
      window.game.scene.getScene("Mundo").scene.restart();
      return "teleporte " + ${JSON.stringify(mapa)} + " (" + ${x} + "," + ${y} + ") " + ${JSON.stringify(dir)};
    })()`);
    await sleep(1300); // restart da cena + fade da camara
  };
  const frameArvore = (chave) => evalJs(
    `(function(){ var s = window.game.scene.getScene("Mundo").frutaisSprites[${JSON.stringify(chave)}]; return s ? s.frame.name : "sem-sprite"; })()`
  );
  const frutas = () => evalJs("(AUR.Estado.mochila.frutas || 0)");

  let falhas = 0;
  const verificar = (ok, msg) => { console.log((ok ? "  PASS " : "  FAIL ") + msg); if (!ok) falhas++; };

  console.log("== 1. TITULO -> INTRO -> INICIAL (rapido) ==");
  await enviar("Page.navigate", { url: URL_TESTE });
  await sleep(5000);
  await tecla("Enter", "Enter", 13); await sleep(1500);
  for (let i = 0; i < 8; i++) await z(650);   // 5 falas + escolha + confirmacao
  await sleep(1500);

  console.log("== 2. Dados estaticos (tiles + mapas) ==");
  const dados = JSON.parse(await evalJs(`(function(){
    var t = AUR.indicesPorNome(game.cache.json.get("tilesjson"));
    var out = { frutal: t.frutal, frutal_vazio: t.frutal_vazio, mapas: {} };
    for (const chave in AUR.MAPAS) {
      var m = AUR.MAPAS[chave];
      var F = [];
      m.linhas.forEach(function(l, y){ [...l].forEach(function(c, x){ if (c === "F") F.push(x + "," + y); }); });
      var I = (m.interacoes || []).filter(function(i){ return i.tipo === "frutal"; }).map(function(i){ return i.x + "," + i.y; });
      F.sort(); I.sort();
      out.mapas[chave] = { F: F, I: I, iguais: JSON.stringify(F) === JSON.stringify(I) };
    }
    return JSON.stringify(out);
  })()`));
  console.log("  " + JSON.stringify(dados));
  verificar(dados.frutal !== undefined && dados.frutal_vazio !== undefined,
    `tiles.json tem frutal (idx ${dados.frutal}) e frutal_vazio (idx ${dados.frutal_vazio})`);
  for (const chave in dados.mapas) {
    verificar(dados.mapas[chave].iguais, `mapa ${chave}: celulas "F" == interacoes frutal (${dados.mapas[chave].F.join(" ") || "nenhum"})`);
  }

  console.log("== 3. Vila: colher a arvore (2,18) ==");
  await teleportar("vila", 2, 17, "down");
  verificar(await frameArvore("vila:2,18") === "tile_" + dados.frutal, "arvore desenhada COM fruta");
  await shot("antes_colheita");
  await z(500);
  await shot("colhido");
  verificar(await frutas() === 1, `mochila tem 1 fruta (=${await frutas()})`);
  verificar(await frameArvore("vila:2,18") === "tile_" + dados.frutal_vazio, "arvore ficou VAZIA");
  verificar(await evalJs("!!AUR.Estado.flags.frutais['vila:2,18']"), "horario guardado em flags.frutais");

  console.log("== 4. Vila: recusa colheita imediata ==");
  await z(500);
  await shot("recolha_negada");
  verificar(await frutas() === 1, "mochila continua com 1 fruta (arvore ainda nao rebentou)");

  console.log("== 5. Rebentagem (envelhecer o timestamp) ==");
  await evalJs("AUR.Estado.flags.frutais['vila:2,18'] = Date.now() - (AUR.FRUTA_REGEN_MS + 5000); AUR.guardar(); 'timestamp envelhecido'");
  await teleportar("vila", 2, 17, "down");
  verificar(await frameArvore("vila:2,18") === "tile_" + dados.frutal, "arvore volta a ter fruta apos reload");
  await z(500);
  verificar(await frutas() === 2, `colheita apos rebentagem: mochila=${await frutas()}`);

  console.log("== 6. Todas as arvores de fruta do jogo ==");
  // Cada arvore: teleporte para um tile livre por perto, de frente para ela, Z.
  const arvores = [
    ["vila", 25, 17, "down", "vila:25,18"],
    ["vila", 29, 16, "down", "vila:29,17"],
    ["estrada", 3, 16, "down", "estrada:3,17"],
    ["estrada", 4, 22, "down", "estrada:4,23"],
    ["estrada", 17, 12, "up", "estrada:17,11"],
  ];
  let esperado = 2; // apos os passos anteriores (colheita + rebentagem)
  for (const [mapa, x, y, dir, chave] of arvores) {
    await teleportar(mapa, x, y, dir);
    await z(500);
    esperado++;
    const n = await frutas();
    verificar(n === esperado, `${chave}: colhida (mochila=${n}, esperado ${esperado})`);
  }
  await shot("ultima_arvore_estrada");

  console.log("== Resultado ==");
  console.log("ERROS(" + erros.length + "):");
  [...new Set(erros)].slice(0, 25).forEach((e) => console.log("  " + e));
  console.log(falhas === 0 && erros.length === 0
    ? "TESTE FRUTAS: TUDO PASSOU (" + (esperado) + " frutas colhidas no total)"
    : "TESTE FRUTAS: FALHOU — " + falhas + " verificacoes, " + erros.length + " erros");

  ws.close();
  chrome.kill();
  process.exit(falhas === 0 && erros.length === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FALHOU O TESTE:", e && e.message ? e.message : e); process.exit(1); });