// =====================================================================
// Monstros de Auroria — versão desktop (Electron)
// O processo principal arranca um servidor estatico local (origem fixa
// 127.0.0.1:8765, para o localStorage guardar o progresso entre arranques)
// e abre uma janela com o jogo.
// =====================================================================
"use strict";
const { app, BrowserWindow, Menu } = require("electron");
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORTA_BASE = 8765;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
};

// Handler estatico da pasta do jogo (com path traversal bloqueado)
function servirPasta(pasta) {
  const raiz = path.resolve(pasta);
  return (req, res) => {
    let pedido = decodeURIComponent((req.url || "/").split("?")[0]);
    if (pedido === "/" || pedido === "") pedido = "/jogo.html";
    const ficheiro = path.resolve(raiz, "." + pedido);
    if (!ficheiro.startsWith(raiz)) { res.writeHead(403); res.end("403"); return; }
    fs.stat(ficheiro, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); res.end("404"); return; }
      const ext = path.extname(ficheiro).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Content-Length": st.size,
        "Cache-Control": "no-cache",
      });
      fs.createReadStream(ficheiro).pipe(res);
    });
  };
}

// Servidor com porta fixa; se estiver ocupada, tenta as 20 seguintes
function abrirServidor(pasta) {
  return new Promise((resolver, rejeitar) => {
    const servidor = http.createServer(servirPasta(pasta));
    let porta = PORTA_BASE;
    const tentar = () => {
      servidor.removeAllListeners("error");
      servidor.once("error", (e) => {
        if (e.code === "EADDRINUSE" && porta < PORTA_BASE + 20) { porta++; tentar(); }
        else rejeitar(e);
      });
      servidor.listen(porta, "127.0.0.1", () => resolver(porta));
    };
    tentar();
  });
}

async function main() {
  Menu.setApplicationMenu(null); // sem menu do Electron
  const pastaJogo = path.join(app.getAppPath(), "game");
  if (!fs.existsSync(path.join(pastaJogo, "jogo.html"))) {
    console.error("Em falta: " + pastaJogo + "/jogo.html — corre primeiro: npm run build");
    app.quit();
    return;
  }
  const porta = await abrirServidor(pastaJogo);
  const janela = new BrowserWindow({
    width: 960,
    height: 540,
    title: "Monstros de Auroria",
    icon: path.join(app.getAppPath(), "build", "icon.ico"),
    backgroundColor: "#000000",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  janela.setMenuBarVisibility(false);
  await janela.loadURL("http://127.0.0.1:" + porta + "/jogo.html");
  janela.webContents.on("page-title-updated", (e) => e.preventDefault());
}

app.whenReady().then(main).catch((e) => { console.error(e); app.quit(); });
app.on("window-all-closed", () => app.quit());