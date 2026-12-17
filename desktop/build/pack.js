// =====================================================================
// pack.js — empacota a versão Windows (exe) com @electron/packager.
// Resultado: ../../dist-exe/Monstros de Auroria-win32-x64/…​.exe
// =====================================================================
"use strict";
const path = require("path");

(async () => {
  // @electron/packager é um módulo ESM — importação dinâmica
  const mod = await import("@electron/packager");
  const packager = mod.default || mod.packager || mod;
  const saidas = await packager({
    dir: path.join(__dirname, ".."),
    name: "Monstros de Auroria",
    platform: "win32",
    arch: "x64",
    icon: path.join(__dirname, "icon.ico"),
    out: path.join(__dirname, "..", "..", "dist-exe"),
    overwrite: true,
  });
  for (const s of saidas) console.log("EMPACOTADO: " + s);
})().catch((e) => { console.error("FALHOU O PACK:", e && e.message ? e.message : e); process.exit(1); });