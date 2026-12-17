// =====================================================================
//  Monstros de Auroria — dados centrais do jogo
//  Tudo o que e' informacao de jogo vive aqui: tipos, tabela de eficacia,
//  golpes, especies (stats + 4 golpes), tabelas de encontro, loja,
//  mapeamento caractere->tile e os MAPAS como arrays de strings.
//  Nenhum asset/nome da Nintendo: tudo original, em portugues de Portugal.
// =====================================================================
"use strict";

window.AUR = window.AUR || {};

// ---------------------------------------------------------------------
// Constantes basicas
// ---------------------------------------------------------------------
AUR.TILE = 16;              // tamanho do tile em pixeis
AUR.LARGURA_ECRAN = 480;    // resolucao interna (ver main.js)
AUR.ALTURA_ECRAN = 270;

// IDs das 12 especies (na ordem do manifest.json)
AUR.IDS_Especies = [
  "fagulha", "brasio", "aquari", "caracaua", "folhito", "tronqueira",
  "zumbinho", "vespaio", "rochoso", "rochedor", "ventinho", "tempesta"
];

// Chaves de audio (carregadas no Boot)
AUR.SFX = [
  "blip", "select", "cancel", "encounter", "hit", "hit_crit", "hit_weak",
  "faint", "throw", "shake", "captured", "escaped", "victory", "levelup",
  "heal", "step", "splash"
];
AUR.MUSICAS = ["vila", "estrada", "batalha", "boss"];

// ---------------------------------------------------------------------
// Tipos e cores (usados na UI mais tarde)
// ---------------------------------------------------------------------
AUR.TIPOS = {
  normal: { nome: "Normal", cor: 0xa8a878 },
  fogo:   { nome: "Fogo",   cor: 0xf08030 },
  agua:   { nome: "Água",   cor: 0x6890f0 },
  planta: { nome: "Planta", cor: 0x78c850 },
  pedra:  { nome: "Pedra",  cor: 0xb8a038 },
  voador: { nome: "Voador", cor: 0xa890f0 },
  inseto: { nome: "Inseto", cor: 0xa8b820 }
};

// ---------------------------------------------------------------------
// Tabela de eficacia (v1: apenas x2 e x1, sem resistencias)
//   fogo   -> planta, inseto
//   agua   -> fogo, pedra
//   planta -> agua, pedra
//   pedra  -> fogo, voador, inseto
//   voador -> inseto, planta
//   inseto -> planta
// ---------------------------------------------------------------------
AUR.EFICACIA = {
  fogo:   { planta: 2, inseto: 2 },
  agua:   { fogo: 2, pedra: 2 },
  planta: { agua: 2, pedra: 2 },
  pedra:  { fogo: 2, voador: 2, inseto: 2 },
  voador: { inseto: 2, planta: 2 },
  inseto: { planta: 2 }
};

AUR.eficacia = function (tipoAtaque, tipoAlvo) {
  const linha = AUR.EFICACIA[tipoAtaque];
  return (linha && linha[tipoAlvo]) || 1;
};

// ---------------------------------------------------------------------
// Golpes (nomes e tipos originais em PT). Cada golpe:
//   { nome, tipo, potencia, precisao, pp }
// ---------------------------------------------------------------------
AUR.GOLPES = {
  // Normal
  investida:      { nome: "Investida",        tipo: "normal", potencia: 40, precisao: 100, pp: 35 },
  golpe_rapido:   { nome: "Golpe Rápido",     tipo: "normal", potencia: 45, precisao: 100, pp: 25 },
  forca_total:    { nome: "Força Total",      tipo: "normal", potencia: 70, precisao: 90,  pp: 15 },
  // Fogo
  faisca:         { nome: "Faísca",           tipo: "fogo",   potencia: 40, precisao: 100, pp: 30 },
  calor_bruto:    { nome: "Calor Bruto",      tipo: "fogo",   potencia: 55, precisao: 100, pp: 20 },
  chama_viva:     { nome: "Chama Viva",       tipo: "fogo",   potencia: 65, precisao: 95,  pp: 15 },
  labareda:       { nome: "Labareda",         tipo: "fogo",   potencia: 90, precisao: 85,  pp: 8 },
  // Água
  jato:           { nome: "Jato de Água",     tipo: "agua",   potencia: 40, precisao: 100, pp: 30 },
  correnteza:     { nome: "Correnteza",       tipo: "agua",   potencia: 55, precisao: 100, pp: 20 },
  borrifao:       { nome: "Borrifão",         tipo: "agua",   potencia: 65, precisao: 95,  pp: 15 },
  onda_choque:    { nome: "Onda de Choque",   tipo: "agua",   potencia: 90, precisao: 85,  pp: 8 },
  // Planta
  folha_naif:     { nome: "Folha Navalha",    tipo: "planta", potencia: 40, precisao: 100, pp: 30 },
  cipos:          { nome: "Chicote de Cipós", tipo: "planta", potencia: 55, precisao: 95,  pp: 20 },
  lamina_folha:   { nome: "Lâmina de Folha",  tipo: "planta", potencia: 65, precisao: 95,  pp: 15 },
  flor_explosiva: { nome: "Flor Explosiva",   tipo: "planta", potencia: 90, precisao: 85,  pp: 8 },
  // Pedra
  pedrada:        { nome: "Pedrada",          tipo: "pedra",  potencia: 40, precisao: 90,  pp: 30 },
  seixoto:        { nome: "Seixoto",          tipo: "pedra",  potencia: 55, precisao: 95,  pp: 20 },
  brita_bruta:    { nome: "Brita Bruta",      tipo: "pedra",  potencia: 65, precisao: 95,  pp: 15 },
  derrocada:      { nome: "Derrocada",        tipo: "pedra",  potencia: 75, precisao: 90,  pp: 10 },
  // Voador
  vendaval:       { nome: "Vendaval",         tipo: "voador", potencia: 40, precisao: 100, pp: 30 },
  asas_cortantes: { nome: "Asas Cortantes",   tipo: "voador", potencia: 55, precisao: 95,  pp: 20 },
  picada:         { nome: "Picada",           tipo: "voador", potencia: 60, precisao: 100, pp: 20 },
  ciclone:        { nome: "Ciclone",          tipo: "voador", potencia: 80, precisao: 85,  pp: 8 },
  // Inseto
  ferroada:       { nome: "Ferroada",         tipo: "inseto", potencia: 40, precisao: 100, pp: 30 },
  zumbido:        { nome: "Zumbido",          tipo: "inseto", potencia: 50, precisao: 95,  pp: 25 },
  aguiada:        { nome: "Agulhada",         tipo: "inseto", potencia: 55, precisao: 95,  pp: 20 },
  enxame:         { nome: "Enxame",           tipo: "inseto", potencia: 70, precisao: 90,  pp: 10 }
};

// ---------------------------------------------------------------------
// Especies: stats base, 4 golpes, taxa de captura, XP base.
//   base = { ps, atq, def, vel }
// ---------------------------------------------------------------------
AUR.ESPECIES = {
  fagulha:   { nome: "Fagulha",   tipo: "fogo",   base: { ps: 45, atq: 52, def: 43, vel: 60 }, golpes: ["faisca", "chama_viva", "investida", "cipos"],          taxaCaptura: 45,  xpBase: 20 },
  brasio:    { nome: "Brasio",    tipo: "fogo",   base: { ps: 62, atq: 72, def: 58, vel: 75 }, golpes: ["chama_viva", "labareda", "forca_total", "derrocada"], taxaCaptura: 45,  xpBase: 32 },
  aquari:    { nome: "Aquari",    tipo: "agua",   base: { ps: 48, atq: 48, def: 52, vel: 50 }, golpes: ["jato", "correnteza", "investida", "pedrada"],          taxaCaptura: 45,  xpBase: 20 },
  caracaua:  { nome: "Caracauá",  tipo: "agua",   base: { ps: 65, atq: 58, def: 70, vel: 38 }, golpes: ["jato", "onda_choque", "pedrada", "investida"],        taxaCaptura: 60,  xpBase: 28 },
  folhito:   { nome: "Folhito",   tipo: "planta", base: { ps: 47, atq: 49, def: 48, vel: 52 }, golpes: ["folha_naif", "cipos", "investida", "pedrada"],        taxaCaptura: 45,  xpBase: 20 },
  tronqueira:{ nome: "Tronqueira",tipo: "planta", base: { ps: 64, atq: 66, def: 62, vel: 42 }, golpes: ["lamina_folha", "flor_explosiva", "cipos", "derrocada"], taxaCaptura: 60, xpBase: 28 },
  zumbinho:  { nome: "Zumbinho",  tipo: "inseto", base: { ps: 38, atq: 44, def: 38, vel: 50 }, golpes: ["ferroada", "zumbido", "investida", "folha_naif"],    taxaCaptura: 190, xpBase: 14 },
  vespaio:   { nome: "Vespaio",   tipo: "inseto", base: { ps: 50, atq: 62, def: 45, vel: 72 }, golpes: ["aguiada", "enxame", "ferroada", "picada"],           taxaCaptura: 150, xpBase: 24 },
  rochoso:   { nome: "Rochoso",   tipo: "pedra",  base: { ps: 50, atq: 55, def: 65, vel: 25 }, golpes: ["pedrada", "seixoto", "investida", "faisca"],         taxaCaptura: 120, xpBase: 22 },
  rochedor:  { nome: "Rochedor",  tipo: "pedra",  base: { ps: 60, atq: 70, def: 80, vel: 30 }, golpes: ["derrocada", "brita_bruta", "seixoto", "chama_viva"], taxaCaptura: 60,  xpBase: 30 },
  ventinho:  { nome: "Ventinho",  tipo: "voador", base: { ps: 40, atq: 45, def: 38, vel: 65 }, golpes: ["vendaval", "asas_cortantes", "investida", "ferroada"], taxaCaptura: 160, xpBase: 16 },
  tempesta:  { nome: "Tempesta",  tipo: "voador", base: { ps: 55, atq: 60, def: 50, vel: 85 }, golpes: ["ciclone", "picada", "vendaval", "enxame"],           taxaCaptura: 90,  xpBase: 26 }
};

// ---------------------------------------------------------------------
// Formulas de progressao
// ---------------------------------------------------------------------
// Stats derivados do nivel: PS = base + nivel*2; restantes = floor(base*2*nivel/100)+5
AUR.statsPara = function (especieId, nivel) {
  const b = AUR.ESPECIES[especieId].base;
  return {
    ps:  b.ps + nivel * 2,
    atq: Math.floor((b.atq * 2 * nivel) / 100) + 5,
    def: Math.floor((b.def * 2 * nivel) / 100) + 5,
    vel: Math.floor((b.vel * 2 * nivel) / 100) + 5
  };
};

// XP necessario para passar do nivel atual para o seguinte (curva simples)
AUR.xpParaProxNivel = function (nivel) {
  return nivel * nivel * 4;
};

// XP ganho ao vencer um monstro
AUR.xpGanho = function (especieVencida, nivelVencido) {
  return Math.floor(AUR.ESPECIES[especieVencida].xpBase * nivelVencido / 7);
};

// ---------------------------------------------------------------------
// Instancia de monstro (membro da equipa ou selvagem)
//   { id, nivel, xp, hp, psMax, atq, def, vel, golpes:[{chave,pp,ppMax}] }
// ---------------------------------------------------------------------
AUR.criarMonstro = function (id, nivel) {
  const esp = AUR.ESPECIES[id];
  const st = AUR.statsPara(id, nivel);
  return {
    id: id,
    nivel: nivel,
    xp: 0,
    hp: st.ps,
    psMax: st.ps,
    atq: st.atq,
    def: st.def,
    vel: st.vel,
    golpes: esp.golpes.map(function (chave) {
      const ppMax = AUR.GOLPES[chave].pp;
      return { chave: chave, pp: ppMax, ppMax: ppMax };
    })
  };
};

// Cura completamente a equipa (PS e PP de todos os golpes).
AUR.curarEquipa = function () {
  for (const m of AUR.Estado.equipa) {
    m.hp = m.psMax;
    for (const g of m.golpes) g.pp = g.ppMax;
  }
};

// Indice do primeiro monstro vivo da equipa (-1 se todos desmaiaram).
AUR.primeiroVivo = function (equipa) {
  for (let i = 0; i < equipa.length; i++) if (equipa[i].hp > 0) return i;
  return -1;
};

// ---------------------------------------------------------------------
// Tabelas de encontro por zona (peso = peso relativo; niveis = [min,max])
// ---------------------------------------------------------------------
AUR.ENCONTROS = {
  estrada: {
    taxa: 0.10,               // ~10% por passo na relva alta
    niveis: [2, 6],
    tabela: [
      { id: "zumbinho", peso: 30 },
      { id: "vespaio",  peso: 20 },
      { id: "ventinho", peso: 25 },
      { id: "rochoso",  peso: 15 },
      { id: "tempesta", peso: 5 },
      { id: "folhito",  peso: 3 },
      { id: "aquari",   peso: 2 }
    ]
  },
  vila: { taxa: 0, niveis: [1, 1], tabela: [] }
};

// Sorteia um encontro a partir da tabela de uma zona (devolve {id, nivel} ou null)
AUR.sortearEncontro = function (zona) {
  const cfg = AUR.ENCONTROS[zona];
  if (!cfg || !cfg.tabela.length) return null;
  let total = 0;
  for (const e of cfg.tabela) total += e.peso;
  let r = Math.random() * total;
  for (const e of cfg.tabela) {
    r -= e.peso;
    if (r <= 0) {
      const [mn, mx] = cfg.niveis;
      const nivel = mn + Math.floor(Math.random() * (mx - mn + 1));
      return { id: e.id, nivel: nivel };
    }
  }
  return null;
};

// ---------------------------------------------------------------------
// Loja (Fase 4+ usa; ja definido para nao bloquear nada)
// ---------------------------------------------------------------------
AUR.LOJA = [
  { id: "pocao",  nome: "Poção",  preco: 200, desc: "Restaura 20 PS." },
  { id: "esfera", nome: "Esfera", preco: 100, desc: "Captura monstros selvagens." }
];

// ---------------------------------------------------------------------
// Mapeamento caractere -> nome de tile (ver tools/make_assets.py)
//   . = grass_a   , = grass_b   T = tallgrass   p = path
//   w = water_0   e = water_edge  t = tree      r = rock
//   f = flower_r  y = flower_y   s = sign       c = fence
//   W = wall      R = roof      D = door        u = window   d = sand
//   F = frutal (arvore de fruta doce: colhe-se com Z, rebenta com o tempo)
// ---------------------------------------------------------------------
AUR.CARACTERES = {
  ".": "grass_a", ",": "grass_b", "T": "tallgrass", "p": "path",
  "w": "water_0", "e": "water_edge", "t": "tree", "r": "rock",
  "f": "flower_r", "y": "flower_y", "s": "sign", "c": "fence",
  "W": "wall", "R": "roof", "D": "door", "u": "window", "d": "sand",
  "F": "frutal"
};

// ---------------------------------------------------------------------
// Frutas (colheita): os tiles "F" dos mapas dao Fruta Doce ao interagir
// (Z). A arvore fica vazia e volta a dar fruta ao fim de FRUTA_REGEN_MS
// (horario de cada colheita guardado em Estado.flags.frutais).
// ---------------------------------------------------------------------
AUR.FRUTA_NOME = "Fruta Doce";
AUR.FRUTA_REGEN_MS = 90 * 1000; // 90 segundos ate a arvore rebentar de novo

// Ler indices/solidez a partir do tilesjson (chamado em runtime, com cache)
AUR.indicesPorNome = function (json) {
  const r = {};
  if (json && json.names) { for (const n of json.names) r[n.name] = n.index; }
  return r;
};
AUR.solidosPorNome = function (json) {
  const r = {};
  if (json && json.names) { for (const n of json.names) r[n.name] = !!n.solid; }
  return r;
};

// Preenche linhas curtas com relva ate' a largura maxima (rede de seguranca)
AUR.normalizarLinhas = function (linhas) {
  let max = 0;
  for (const l of linhas) if (l.length > max) max = l.length;
  return linhas.map(function (l) {
    return l.length < max ? l + ".".repeat(max - l.length) : l;
  });
};

// Utilitário de diagnóstico (correr na consola: AUR.validarMapas())
AUR.validarMapas = function () {
  let ok = true;
  for (const chave in AUR.MAPAS) {
    const ls = AUR.MAPAS[chave].linhas;
    const larguras = {};
    for (const l of ls) larguras[l.length] = true;
    const unicas = Object.keys(larguras);
    if (unicas.length > 1) {
      ok = false;
      console.warn("[AUR] Mapa '" + chave + "' tem larguras diferentes:", unicas);
    } else {
      console.log("[AUR] Mapa '" + chave + "': " + ls.length + "x" + ls[0].length);
    }
  }
  return ok;
};

// =====================================================================
// MAPAS — arrays de strings (ver legenda de CARACTERES acima)
// Metadados por mapa: nome, musica, spawn {x,y}, saidas [{x,y,destino,
// spawnX,spawnY,dir}]. As saidas ligam Vila Corala <-> Estrada Verde.
// =====================================================================
AUR.MAPAS = {

  // -------------------------------------------------------------------
  // VILA CORALA — vila costeira (32 x 26). Mar a sul, saida a norte.
  // -------------------------------------------------------------------
  vila: {
    nome: "Vila Corala",
    musica: "vila",
    spawn: { x: 15, y: 18 },
    saidas: [
      // Saida a norte (topo) -> Estrada Verde
      { x: 15, y: 0, destino: "estrada", spawnX: 9,  spawnY: 44, dir: "up" },
      { x: 16, y: 0, destino: "estrada", spawnX: 9,  spawnY: 44, dir: "up" }
    ],
    // Interacoes: tiles com os quais se interage de frente (Z/Enter).
    //   cura = Centro de Cura · casa = casa do jogador · loja = loja
    //   casa2 = outra casa (sabor) · placa = placa de aviso
    interacoes: [
      { x: 6,  y: 6,  tipo: "cura" },   // Centro de Cura (porta do 1. predio)
      { x: 23, y: 7,  tipo: "loja" },   // Loja (porta do 2. predio)
      { x: 8,  y: 14, tipo: "casa" },   // Casa do jogador (porta do 3. predio)
      { x: 23, y: 16, tipo: "casa2" },  // Casa de um residente (porta do 4. predio)
      { x: 18, y: 10, tipo: "placa", texto: "Vila Corala - o primeiro passo de toda a jornada." },
      // Arvores de fruta doce (colheita com Z; ver tools/test_fruit.js)
      { x: 2,  y: 18, tipo: "frutal" },
      { x: 25, y: 18, tipo: "frutal" },
      { x: 29, y: 17, tipo: "frutal" }
    ],
    // NPCs: dialogue simples; sprite proprio em npcs.png (campo "sprite").
    npcs: [
      { x: 10, y: 19, dir: "down", nome: "Velho Marés", sprite: "velho_mares",
        falas: [
          "O mar de Corala dá-nos peixe... e sonhos.",
          "Os monstros do tipo voador adoram a brisa do mar!"
        ] },
      { x: 12, y: 8, dir: "down", nome: "Menina Lia", sprite: "menina_lia",
        falas: [
          "O Centro de Cura fica a noroeste, perto das casas.",
          "A minha mãe diz que a relva alta esconde monstros selvagens..."
        ] }
    ],
    linhas: [
      // Topo (linhas 0-1): borda de arvores com o caminho da saida a norte
      // nas colunas 15-16. Construido com repeat() para garantir 32 colunas.
      "t".repeat(15) + "pp" + "t".repeat(15),
      "t".repeat(15) + "pp" + "t".repeat(15),
      // Linha 2: o caminho continua para o interior da vila (colunas 15-16).
      "t" + ".".repeat(14) + "pp" + ".".repeat(14) + "t",
      "t..RRRRRRRRR...................t",
      "t..RRRRRRRRR........RRRRRRRR...t",
      "t..WuWWWWWWu........RRRRRRRR...t",
      "t..WWWDWWWWW........WuWWWWuW...t",
      "t.....ppppppppppp...WWWDWWWW...t",
      "t..............ppppppppp.......t",
      "t..............pp..............t",
      "t..............pp.s............t",
      "t....RRRRRRRR..pp..............t",
      "t....RRRRRRRR..pp..............t",
      "t....WuWWWWuW..pp...RRRRRRRR...t",
      "t....WWWDWWWW..pp...RRRRRRRR...t",
      "t.......ppppppppp...WuWWWWuW...t",
      "t..............pp...WWWDWWWW...t",
      "t..............ppppppppp.....F.t",
      "t.Ff...........pp...y....F.....t",
      "t..............pp........r.....t",
      "t,.............pp..............t",
      "tddddddddddddddppddddddddddddddt",
      "tddddddddddddddppddddddddddddddt",
      "teeeeeeeeeeeeeeeeeeeeeeeeeeeeeet",
      "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww",
      "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww"
    ]
  },

  // -------------------------------------------------------------------
  // ESTRADA VERDE — estrada a norte da vila (20 x 46). Rita no topo,
  // praia a poente (linhas 16-30), relva alta para encontros.
  // -------------------------------------------------------------------
  estrada: {
    nome: "Estrada Verde",
    musica: "estrada",
    spawn: { x: 9, y: 44 },
    saidas: [
      // Saida a sul (base) -> Vila Corala
      { x: 9,  y: 45, destino: "vila", spawnX: 15, spawnY: 2, dir: "down" },
      { x: 10, y: 45, destino: "vila", spawnX: 15, spawnY: 2, dir: "down" }
    ],
    interacoes: [
      // Placas: conta-se "tt" + 3 pontos -> a placa fica na coluna 5
      { x: 5, y: 5,  tipo: "placa", texto: "Estrada Verde - cuidado: monstros selvagens vivem na relva alta." },
      { x: 5, y: 44, tipo: "placa", texto: "Saida para Vila Corala, a sul. Bom caminho!" },
      // Arvores de fruta doce (colheita com Z)
      { x: 3,  y: 17, tipo: "frutal" },
      { x: 4,  y: 23, tipo: "frutal" },
      { x: 17, y: 11, tipo: "frutal" }
    ],
    npcs: [
      { x: 14, y: 12, dir: "left", nome: "Guarda Pedro", sprite: "guarda_pedro",
        falas: [
          "Cuido da relva desta estrada há anos.",
          "Monstros selvagens escondem-se nos tufos mais altos. Pisa com cuidado!",
          "Em caso de dúvida, cura na Vila Corala antes de seguir a norte."
        ] }
    ],
    linhas: [
      "tttttttttttttttttttt",
      "tttttttttttttttttttt",
      "tt......pppp......tt",
      "tt......pppp......tt",
      "tt......pppp......tt",
      "tt...s..pppp......tt",
      "tt.TTTT.pppp......tt",
      "tt.TTTT.pppp......tt",
      "tt.TTTT.pppp......tt",
      "tt......pppp......tt",
      "tt......pppp....rrtt",
      "tt......pppp.....Ftt",
      "tt......pppp.TTTT.tt",
      "tt......pppp.TTTT.tt",
      "tt......pppp.TTTT.tt",
      "tt......pppp......tt",
      "wed.....pppp......tt",
      "wedF....pppp......tt",
      "wed..f..pppp......tt",
      "wed.....pppp.TTTT.tt",
      "wed.....pppp......tt",
      "wed..r..pppp......tt",
      "wed.....pppp......tt",
      "wed.F...pppp......tt",
      "wed.....pppp......tt",
      "wed.....pppp......tt",
      "wed.....pppp.TTTT.tt",
      "wed.....pppp.TTTT.tt",
      "wed.....pppp......tt",
      "wed.....pppp......tt",
      "wed.....pppp......tt",
      "tt......pppp......tt",
      "tt......pppp......tt",
      "tt.TTTT.pppp......tt",
      "tt.TTTT.pppp......tt",
      "tt.TTTT.pppp......tt",
      "tt......pppp......tt",
      "tt......pppp....yytt",
      "tt......pppp......tt",
      "tt......pppp......tt",
      "tt......pppp......tt",
      "tt......pppp......tt",
      "tt......pppp......tt",
      "tt...s..pppp......tt",
      "tt......pppp......tt",
      "tt......pppp......tt"
    ]
  }
};