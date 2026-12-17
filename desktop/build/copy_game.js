// =====================================================================
// copy_game.js — copia os ficheiros do jogo para desktop/game/
// (esta pasta é a que o Electron empacota e serve).
// Corre antes de: npm run dist  (ou npm run build)
// =====================================================================
"use strict";
const fs = require("fs");
const path = require("path");

const RAIZ = path.join(__dirname, "..", "..");   // pokemon-hd2d/
const ALVO = path.join(__dirname, "..", "game"); // desktop/game/

const PASTAS = ["js", "assets", "lib"];
const FICHEIROS = ["jogo.html"];

function copiar(origem, destino) {
  fs.mkdirSync(destino, { recursive: true });
  for (const e of fs.readdirSync(origem, { withFileTypes: true })) {
    const o = path.join(origem, e.name);
    const d = path.join(destino, e.name);
    if (e.isDirectory()) copiar(o, d);
    else fs.copyFileSync(o, d);
  }
}

function contar(dir) {
  let n = 0, bytes = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { const r = contar(path.join(dir, e.name)); n += r[0]; bytes += r[1]; }
    else { n++; bytes += fs.statSync(path.join(dir, e.name)).size; }
  }
  return [n, bytes];
}

fs.rmSync(ALVO, { recursive: true, force: true });
for (const p of PASTAS) copiar(path.join(RAIZ, p), path.join(ALVO, p));
for (const f of FICHEIROS) fs.copyFileSync(path.join(RAIZ, f), path.join(ALVO, f));

const [n, bytes] = contar(ALVO);
console.log("game/ pronto: " + n + " ficheiros, " + (bytes / 1048576).toFixed(1) + " MB");