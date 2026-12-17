# -*- coding: utf-8 -*-
"""Gera os assets base do jogo: tiles, heroi, orb, pocao. Arte original (sem assets da Nintendo)."""
import json, math, os, random
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
T = 16  # tamanho do tile

# ---------------- paleta ----------------
def hx(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) + (255,)

PAL = {
    "grass_mid": hx("74b448"), "grass_light": hx("96d05c"), "grass_dark": hx("569438"),
    "path": hx("dec48c"), "path_dark": hx("c4a66e"), "path_light": hx("eed8a8"),
    "sand": hx("eedea8"), "sand_dark": hx("d6c28a"),
    "water_mid": hx("488cd8"), "water_light": hx("7ebeF0".lower()), "water_dark": hx("2e68b8"), "foam": hx("d8ecf8"),
    "tree_dark": hx("2e6e36"), "tree_mid": hx("469642"), "tree_light": hx("6ebe5a"),
    "trunk": hx("865a30"), "trunk_dark": hx("624022"),
    "wall": hx("f0e4be"), "wall_dark": hx("cebc92"), "wall_line": hx("aa9670"),
    "roof": hx("ce5448"), "roof_dark": hx("a03a32"), "roof_light": hx("e87460"),
    "door": hx("966234"), "door_dark": hx("6c4424"), "door_light": hx("ba824a"),
    "glass": hx("96d2ec"), "glass_dark": hx("5aa4c8"), "frame": hx("465060"),
    "fence": hx("b08450"), "fence_dark": hx("805c34"),
    "sign": hx("c4965c"), "sign_dark": hx("8c6438"),
    "rock": hx("96969c"), "rock_dark": hx("6c6c74"), "rock_light": hx("bebec4"),
    "flower_r": hx("e25454"), "flower_y": hx("f6ce58"), "flower_c": hx("fdf6e0"),
    "white": hx("ffffff"), "black": hx("20242c"),
}

def new_tile():
    return Image.new("RGBA", (T, T), (0, 0, 0, 0))

def put(px, x, y, col):
    if 0 <= x < T and 0 <= y < T:
        px[y][x] = col

def noise_fill(rng, base, light, dark, density=0.18):
    px = [[base] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            r = rng.random()
            if r < density:
                px[y][x] = light
            elif r < density * 2:
                px[y][x] = dark
    return px

def to_img(px):
    img = Image.new("RGBA", (T, T))
    img.putdata([px[y][x] for y in range(T) for x in range(T)])
    return img

# ---------------- tiles procedurais ----------------
def tile_grass(seed):
    rng = random.Random(seed)
    px = noise_fill(rng, PAL["grass_mid"], PAL["grass_light"], PAL["grass_dark"], 0.16)
    # tufos de relva
    for _ in range(4):
        x = rng.randrange(1, T - 1); y = rng.randrange(2, T - 1)
        put(px, x, y, PAL["grass_dark"]); put(px, x, y - 1, PAL["grass_light"])
    return to_img(px)

def tile_path(seed):
    rng = random.Random(seed)
    px = noise_fill(rng, PAL["path"], PAL["path_light"], PAL["path_dark"], 0.14)
    for _ in range(3):  # seixos
        x = rng.randrange(2, T - 2); y = rng.randrange(2, T - 2)
        put(px, x, y, PAL["path_dark"])
    return to_img(px)

def tile_sand(seed):
    rng = random.Random(seed)
    px = noise_fill(rng, PAL["sand"], PAL["sand"], PAL["sand_dark"], 0.12)
    return to_img(px)

def tile_water(frame):
    px = [[PAL["water_mid"]] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            if (y + frame * 4) % 8 == 0:
                px[y][x] = PAL["water_dark"] if (x + frame) % 5 else PAL["water_light"]
    # cristas de onda
    waves = [(2, 3), (9, 6), (5, 11), (12, 13)] if frame == 0 else [(4, 4), (11, 7), (7, 12), (1, 14)]
    for x, y in waves:
        put(px, x, y, PAL["water_light"]); put(px, x + 1, y, PAL["water_light"]); put(px, x + 2, y, PAL["foam"])
    return to_img(px)

def tile_tallgrass():
    px = noise_fill(random.Random(7), hx("4c8c3a"), PAL["grass_mid"], hx("34682c"), 0.22)
    # tufos em "V"
    tufts = [(2, 12), (6, 9), (10, 13), (13, 8), (8, 5), (3, 6), (12, 3)]
    for x, y in tufts:
        put(px, x, y + 2, PAL["grass_dark"]); put(px, x + 1, y + 1, PAL["grass_light"]); put(px, x + 2, y + 2, PAL["grass_dark"])
        put(px, x + 1, y, PAL["grass_light"]); put(px, x + 1, y + 2, PAL["grass_dark"])
    return to_img(px)

def tile_tree():
    px = [[PAL["grass_mid"]] * T for _ in range(T)]
    cx, cy, r = 7.5, 6.0, 6.2
    for y in range(T):
        for x in range(T):
            d = math.hypot(x - cx, (y - cy) * 1.15)
            if d < r:
                c = PAL["tree_mid"]
                if d > r - 1.6: c = PAL["tree_dark"]
                elif math.hypot(x - cx + 2, (y - cy + 2) * 1.2) < r - 2.5: c = PAL["tree_light"]
                px[y][x] = c
    # tronco
    for y in range(10, T):
        px[y][7] = PAL["trunk"]; px[y][8] = PAL["trunk_dark"]
    return to_img(px)

def _frutal_px():
    # Base partilhada das arvores de fruta: relva + copa + tronco
    # (mesma forma de tile_tree, sem frutos).
    px = [[PAL["grass_mid"]] * T for _ in range(T)]
    cx, cy, r = 7.5, 6.0, 6.2
    for y in range(T):
        for x in range(T):
            d = math.hypot(x - cx, (y - cy) * 1.15)
            if d < r:
                c = PAL["tree_mid"]
                if d > r - 1.6: c = PAL["tree_dark"]
                elif math.hypot(x - cx + 2, (y - cy + 2) * 1.2) < r - 2.5: c = PAL["tree_light"]
                px[y][x] = c
    for y in range(10, T):
        px[y][7] = PAL["trunk"]; px[y][8] = PAL["trunk_dark"]
    return px

def tile_fruta():
    # Arvore de fruta doce da Auroria: copa normal + frutos laranja (2x2)
    px = _frutal_px()
    for (fx, fy) in [(3, 5), (10, 4), (6, 8)]:
        put(px, fx, fy, hx("f08c28")); put(px, fx + 1, fy, hx("ffb050"))
        put(px, fx, fy + 1, hx("d87020")); put(px, fx + 1, fy + 1, hx("f08c28"))
    return to_img(px)

def tile_fruta_vazia():
    # Mesma arvore depois da colheita (sem frutos) — rebentam com o tempo
    return to_img(_frutal_px())

def tile_rock():
    px = [[PAL["grass_mid"]] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            d = math.hypot((x - 7.5) * 1.1, (y - 9) * 1.25)
            if d < 6.2:
                c = PAL["rock"]
                if d > 5: c = PAL["rock_dark"]
                elif math.hypot(x - 5.5, y - 7) < 2.6: c = PAL["rock_light"]
                px[y][x] = c
    return to_img(px)

def tile_flower(color):
    px = noise_fill(random.Random(3), PAL["grass_mid"], PAL["grass_light"], PAL["grass_dark"], 0.14)
    for fx, fy in [(4, 4), (11, 9), (6, 12)]:
        put(px, fx, fy - 1, color); put(px, fx - 1, fy, color); put(px, fx + 1, fy, color); put(px, fx, fy + 1, color)
        put(px, fx, fy, PAL["flower_c"] if color == PAL["flower_r"] else PAL["flower_r"])
    return to_img(px)

def tile_sign():
    px = noise_fill(random.Random(3), PAL["grass_mid"], PAL["grass_light"], PAL["grass_dark"], 0.14)
    for y in range(8, T):  # poste
        px[y][7] = PAL["sign_dark"]; px[y][8] = PAL["sign_dark"]
    for y in range(2, 9):  # placa
        for x in range(2, 14):
            px[y][x] = PAL["sign"]
    for x in range(2, 14):
        px[2][x] = PAL["sign_dark"]; px[8][x] = PAL["sign_dark"]
    for y in range(2, 9):
        px[y][2] = PAL["sign_dark"]; px[y][13] = PAL["sign_dark"]
    for x in range(4, 12, 2):  # "texto"
        px[4][x] = PAL["sign_dark"]; px[6][x + 1 if x + 1 < 12 else x] = PAL["sign_dark"]
    return to_img(px)

def tile_wall():
    px = [[PAL["wall"]] * T for _ in range(T)]
    for y in (3, 7, 11, 15):
        for x in range(T): px[y][x] = PAL["wall_line"]
    for y in range(T):
        px[y][0] = PAL["wall_dark"]; px[y][T - 1] = PAL["wall_dark"]
    return to_img(px)

def tile_roof():
    px = [[PAL["roof"]] * T for _ in range(T)]
    for y in range(T):
        off = 0 if (y // 4) % 2 == 0 else 4
        if y % 4 == 3:
            for x in range(T): px[y][x] = PAL["roof_dark"]
        else:
            for x in range(0, T, 8):
                px[y][(x + off) % T] = PAL["roof_light"]; px[y][(x + off + 1) % T] = PAL["roof_dark"]
    return to_img(px)

def tile_door():
    px = [[PAL["wall"]] * T for _ in range(T)]
    for y in range(2, T):
        for x in range(3, 13):
            px[y][x] = PAL["door"]
    for y in range(2, T):
        px[y][3] = PAL["door_dark"]; px[y][12] = PAL["door_dark"]
    for x in range(3, 13): px[2][x] = PAL["door_dark"]
    for y in range(4, 9):  # painel
        for x in range(5, 11): px[y][x] = PAL["door_light"]
    for y in range(4, 9):
        px[y][5] = PAL["door"]; px[y][10] = PAL["door"]
    for x in range(5, 11): px[4][x] = PAL["door"]; px[8][x] = PAL["door"]
    put(px, 10, 11, hx("f6ce58"))  # macaneta
    return to_img(px)

def tile_window():
    px = [[PAL["wall"]] * T for _ in range(T)]
    for y in range(3, 13):
        for x in range(3, 13):
            px[y][x] = PAL["glass"]
    for y in range(3, 13):
        px[y][3] = PAL["frame"]; px[y][12] = PAL["frame"]
    for x in range(3, 13):
        px[3][x] = PAL["frame"]; px[12][x] = PAL["frame"]
    for y in range(4, 12): px[y][7] = PAL["frame"]; px[y][8] = PAL["glass_dark"]
    for x in range(4, 12): px[7][x] = PAL["frame"]
    put(px, 5, 5, PAL["foam"]); put(px, 6, 4, PAL["foam"])
    return to_img(px)

def tile_fence():
    px = noise_fill(random.Random(3), PAL["grass_mid"], PAL["grass_light"], PAL["grass_dark"], 0.14)
    for y in range(4, 14):
        px[y][2] = PAL["fence"]; px[y][3] = PAL["fence_dark"]
        px[y][12] = PAL["fence"]; px[y][13] = PAL["fence_dark"]
    for x in range(T):
        px[6][x] = PAL["fence"]; px[10][x] = PAL["fence"]
        px[7][x] = PAL["fence_dark"] if x % 4 else PAL["fence"]
    return to_img(px)

# ---------------- personagens (ASCII art 16x16, motor v2) ----------------
# Caracteres: c/C/h chapeu (base/escuro/brilho) | H cabelo | s/S pele (base/sombra)
# e olho | w brilho | m boca | j/J/t casaco (base/sombra/brilho) | x branco
# p/P calcas | b/B botas | d/D vestido | gculos (g)
OUTL = hx("1a1c24")

BASE_PAL = {
    "c": hx("c84040"), "C": hx("8c2828"), "h": hx("e87060"),
    "H": hx("4a3226"),
    "s": hx("f2c29a"), "S": hx("d29a72"),
    "e": hx("22303a"), "w": hx("ffffff"), "m": hx("b06a50"),
    "j": hx("3a8a84"), "J": hx("266058"), "t": hx("58b0a8"),
    "x": hx("f0f0f0"),
    "p": hx("484854"), "P": hx("303038"),
    "b": hx("8a5a30"), "B": hx("5c3a1c"),
    "d": hx("e8b830"), "D": hx("b08018"),
    "g": hx("20242c"),
    "r": hx("9aa0a8"),
}

# 9 modelos base (a direita = espelho da esquerda). Cada linha tem 16 colunas.
_T = {
    "down_idle": [
        "................",
        ".....cccccc.....",
        "....cchccccc....",
        "...cccccccccc...",
        "...CCCCCCCCCC...",
        "...HHssssssHH...",
        "...HssssssssH...",
        "...HseesseesH...",
        "...HssssssssH...",
        "....sSSmmSSs....",
        "...tjjjjjjjjt...",
        "..sjjjjxxjjjjs..",
        "..sjjjjxxjjjjs..",
        "...JJJJJJJJJJ...",
        "....pp....pp....",
        "....bb....bb....",
    ],
    "down_walk1": None,  # preencherido abaixo (pernas em tesoura)
    "down_walk2": None,
    "up_idle": [
        "................",
        ".....cccccc.....",
        "....cchccccc....",
        "...cccccccccc...",
        "...cccccccccc...",
        "...HHHHHHHHHH...",
        "...HHHHHHHHHH...",
        "...HHHHHHHHHH...",
        "....HHHHHHHH....",
        "....ssSSSSss....",
        "...tjjjjjjjjt...",
        "..sjjjjjjjjjjs..",
        "..sjjjjjjjjjjs..",
        "...JJJJJJJJJJ...",
        "....pp....pp....",
        "....bb....bb....",
    ],
    "up_walk1": None,
    "up_walk2": None,
    "left_idle": [
        "................",
        ".....cccccc.....",
        "....cchccccc....",
        "...cccccccccc...",
        ".CCCCCCCccc.....",
        "..HHssssssHH....",
        "..HssssssssH....",
        "..HsessssHH.....",
        "..HsssSSssH.....",
        "...ssmmss.......",
        "...tjjjjjjt.....",
        "..sjjjxxjjjs....",
        "..sjjjxxjjjs....",
        "...JJJJJJJJ.....",
        "....pp..pp......",
        "....bb..bb......",
    ],
    "left_walk1": None,
    "left_walk2": None,
}

# pernas em tesoura: walk1 = perna da frente a esquerda; walk2 = espelhado
def _legs(prefix, a, b, c, d):
    """prefix = linhas 0-13 do modelo base; a/b = pernas botas."""
    return _T[prefix][:14] + [a, b]

for _d in ("down", "up"):
    _base = _T[_d + "_idle"]
    # passadas assimetricas: walk1 estende a perna esquerda, walk2 a direita
    _T[_d + "_walk1"] = _base[:14] + ["...ppp....pp....", "..bbb.....bb...."]
    _T[_d + "_walk2"] = _base[:14] + ["....pp....ppp...", "....bb.....bbb.."]
_T["left_walk1"] = _T["left_idle"][:14] + ["...ppp..pp......", "..bbb..bb......."]
_T["left_walk2"] = _T["left_idle"][:14] + ["....pp..ppp.....", "....bb..bbb....."]

# topo de cabelo (substitui o chapeu nas linhas 1-4 quando sem_chapeu)
SEMCCHAPEU = {
    "down": [
        "................",
        ".....HHHHHH.....",
        "....HHHHHHHH....",
        "...HHHHHHHHHH...",
        "...HHHHHHHHHH...",
    ],
    "up": [
        "................",
        ".....HHHHHH.....",
        "....HHHHHHHH....",
        "...HHHHHHHHHH...",
        "...HHHHHHHHHH...",
    ],
    "left": [
        "................",
        ".....HHHHHH.....",
        "....HHHHHHHH....",
        "...HHHHHHHHHH...",
        "...HHHHHHHHHH...",
    ],
}

# overlays por personagem+direcao: lista de (x, y, char) aplicados por cima
OVERLAYS = {
    # Velho Marés: barba gris + sobrancelhas + bengala de 2 px
    ("velho_mares", "down"): [(5, 9, "r"), (6, 9, "r"), (9, 9, "r"), (10, 9, "r"),
                               (6, 8, "r"), (9, 8, "r"), (5, 6, "r"), (10, 6, "r"),
                               (13, 9, "b"), (14, 9, "b"), (14, 10, "b"), (15, 10, "b"),
                               (14, 11, "b"), (15, 11, "b"), (14, 12, "b"), (15, 12, "b"),
                               (14, 13, "b"), (15, 13, "b"), (14, 14, "b"), (15, 14, "b"),
                               (14, 15, "b"), (15, 15, "b")],
    ("velho_mares", "up"): [(14, 9, "b"), (15, 9, "b"), (14, 10, "b"), (15, 10, "b"),
                             (14, 11, "b"), (15, 11, "b"), (14, 12, "b"), (15, 12, "b"),
                             (14, 13, "b"), (15, 13, "b"), (14, 14, "b"), (15, 14, "b"),
                             (14, 15, "b"), (15, 15, "b")],
    ("velho_mares", "left"): [(4, 9, "r"), (5, 9, "r"), (3, 8, "r"), (4, 6, "r"),
                               (12, 10, "b"), (13, 10, "b"), (12, 11, "b"), (13, 11, "b"),
                               (12, 12, "b"), (13, 12, "b"), (12, 13, "b"), (13, 13, "b"),
                               (12, 14, "b"), (13, 14, "b"), (12, 15, "b"), (13, 15, "b")],
    # Menina Lia: coilhas aos saltos + lacinhos brancos
    ("menina_lia", "down"): [(1, 6, "H"), (2, 6, "H"), (1, 7, "H"), (2, 7, "H"),
                              (13, 6, "H"), (14, 6, "H"), (13, 7, "H"), (14, 7, "H"),
                              (2, 5, "x"), (13, 5, "x")],
    ("menina_lia", "up"): [(2, 6, "H"), (3, 6, "H"), (2, 7, "H"),
                            (12, 6, "H"), (13, 6, "H"), (12, 7, "H"), (13, 7, "H")],
    ("menina_lia", "left"): [(11, 6, "H"), (11, 7, "H"), (12, 7, "H")],
    # Guarda Pedro:culos escuros estreitos + cinto branco
    ("guarda_pedro", "down"): [(5, 7, "g"), (6, 7, "g"), (9, 7, "g"), (10, 7, "g"),
                                (7, 11, "j"), (8, 11, "j"),
                                (3, 12, "x"), (4, 12, "x"), (5, 12, "x"), (6, 12, "x"),
                                (7, 12, "x"), (8, 12, "x"), (9, 12, "x"), (10, 12, "x"),
                                (11, 12, "x"), (12, 12, "x")],
    ("guarda_pedro", "up"): [(3, 12, "x"), (4, 12, "x"), (5, 12, "x"), (6, 12, "x"),
                              (7, 12, "x"), (8, 12, "x"), (9, 12, "x"), (10, 12, "x"),
                              (11, 12, "x"), (12, 12, "x")],
    ("guarda_pedro", "left"): [(4, 7, "g"), (5, 7, "g"),
                                (6, 11, "j"), (7, 11, "j"),
                                (3, 12, "x"), (4, 12, "x"), (5, 12, "x"), (6, 12, "x"),
                                (7, 12, "x"), (8, 12, "x"), (9, 12, "x"), (10, 12, "x")],
}

# personagens: palette override + flags
PERSONAGENS = {
    "heroi": {
        "pal": {},
        "sem_chapeu": False,
        "vestido": False,
    },
    "velho_mares": {
        "pal": {"H": hx("a8acb4"), "j": hx("8a6440"), "J": hx("5c4028"), "t": hx("a8845c"),
                 "p": hx("3c3c46"), "P": hx("26262e"), "b": hx("4a3018"), "x": hx("d8d4c8")},
        "sem_chapeu": True,
        "vestido": False,
    },
    "menina_lia": {
        "pal": {"H": hx("a05828"), "j": hx("e878a0"), "J": hx("c05878"), "t": hx("f4a0c0"),
                 "d": hx("e878a0"), "D": hx("c05878"),
                 "p": hx("f2c29a"), "P": hx("d29a72"), "b": hx("8a4a30"), "x": hx("fff4d8")},
        "sem_chapeu": True,
        "vestido": True,
    },
    "guarda_pedro": {
        "pal": {"c": hx("4a7a48"), "C": hx("2c5430"), "h": hx("6ca068"),
                 "j": hx("3a6a3c"), "J": hx("224826"), "t": hx("5c9460"),
                 "p": hx("384858"), "P": hx("24303c"), "b": hx("3c3c46")},
        "sem_chapeu": False,
        "vestido": False,
    },
}

def _aplica_overlay(rows, ov):
    rows = [list(r) for r in rows]
    for x, y, ch in ov:
        if 0 <= y < 16 and 0 <= x < 16:
            rows[y][x] = ch
    return ["".join(r) for r in rows]

def _vestido_rows(rows, dir_key):
    """Troca calcas/botas por vestido evasé (linhas 14-15) + barra escura (13)."""
    rows = list(rows)
    rows[13] = "...DDDDDDDDDD..."
    if dir_key == "down" or dir_key == "up":
        rows[14] = "...dddddddddd..."
        rows[15] = "...bb......bb..."
    else:
        rows[14] = "...dddddd......."
        rows[15] = "...bb..........."
    return rows

def desenha_pessoa(char_id, dir_key, frame, pal_extra=None):
    """Devolve a imagem 16x16 de um personagem (com contorno automatico)."""
    cfg = PERSONAGENS[char_id]
    pal = dict(BASE_PAL)
    pal.update(cfg["pal"])
    if pal_extra:
        pal.update(pal_extra)
    key = f"{dir_key}_{frame}"
    rows = _T[key]
    for _i, _r in enumerate(rows):
        assert len(_r) == 16, f"{char_id}/{key} linha {_i}: {len(_r)} colunas (esperava 16)"
    # sem chapeu: substitui linhas 1-4 pelo topo de cabelo (todas as frames)
    if cfg["sem_chapeu"]:
        topo = SEMCCHAPEU[dir_key] if dir_key in SEMCCHAPEU else SEMCCHAPEU["down"]
        rows = topo + rows[5:]
    ov = OVERLAYS.get((char_id, dir_key), [])
    if ov:
        rows = _aplica_overlay(rows, ov)
    if cfg["vestido"]:
        rows = _vestido_rows(rows, dir_key)
    img = ascii_to_img(rows, pal)
    return auto_outline(img, OUTL)

def auto_outline(img, cor):
    """Contorno escuro em todos os pixels transparentes encostados a pixels cheios."""
    w, h = img.size
    px = img.load()
    edge = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 0:
                        edge.append((x, y))
                        break
    for x, y in edge:
        px[x, y] = cor
    return img

def check_maps(maps, w, h):
    for name, rows in maps.items():
        assert len(rows) == h, f"{name}: tem {len(rows)} linhas, esperava {h}"
        for i, r in enumerate(rows):
            assert len(r) == w, f"{name} linha {i}: {len(r)} cols, esperava {w}"

def ascii_to_img(rows, pal, scale=1):
    img = Image.new("RGBA", (T * scale, T * scale))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            col = pal.get(ch)
            if col:
                img.paste(col, (x * scale, y * scale, (x + 1) * scale, (y + 1) * scale))
    return img

def mirror_h(img):
    return img.transpose(Image.FLIP_LEFT_RIGHT)

# ---------------- orb e pocao ----------------
def make_orb():
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    top = hx("7a4ad8"); bot = hx("e8e8f0"); band = hx("2a2a38"); star = hx("f6e27a")
    cx, cy, r = 7.5, 7.5, 7.0
    for y in range(16):
        for x in range(16):
            dd = math.hypot(x - cx, y - cy)
            if dd <= r:
                if abs(y - 7.5) < 1.2: c = band
                elif y < 7.5: c = top
                else: c = bot
                if dd > r - 1: c = hx("1a1a24") if c != band else band
                img.putpixel((x, y), c)
    # estrela no centro
    for dx, dy in [(0, -2), (-2, 0), (2, 0), (0, 2), (-1, -1), (1, -1), (-1, 1), (1, 1), (0, 0)]:
        img.putpixel((int(cx + dx), int(cy + dy)), star)
    img.putpixel((4, 4), hx("ffffff"))
    return img

def make_potion():
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    liq = hx("e8648c"); glass = hx("c8e8f4"); cork = hx("a07038"); out = hx("2a2a38")
    for y in range(16):
        for x in range(16):
            dd = math.hypot(x - 7.5, y - 10.5)
            if 3.0 <= dd <= 4.6: img.putpixel((x, y), out)
            elif dd < 3.0:
                img.putpixel((x, y), liq if y >= 9 else glass)
    for y in range(3, 8):
        for x in range(6, 10):
            dd = math.hypot(x - 7.5, y - 5.5)
            if abs(dd - 2.2) < 0.9: img.putpixel((x, y), out)
    for y in range(1, 4):
        for x in range(6, 10): img.putpixel((x, y), cork)
    img.putpixel((5, 9), hx("ffffff")); img.putpixel((6, 9), hx("ffffff"))
    return img

# ---------------- main ----------------
def main():
    os.makedirs(ASSETS, exist_ok=True)
    tiles = [
        ("grass_a", tile_grass(11)), ("grass_b", tile_grass(22)),
        ("tallgrass", tile_tallgrass()), ("path", tile_path(33)),
        ("water_0", tile_water(0)), ("water_1", tile_water(1)),
        ("tree", tile_tree()), ("rock", tile_rock()),
        ("flower_r", tile_flower(PAL["flower_r"])), ("flower_y", tile_flower(PAL["flower_y"])),
        ("sign", tile_sign()), ("fence", tile_fence()),
        ("wall", tile_wall()), ("roof", tile_roof()),
        ("door", tile_door()), ("window", tile_window()),
        ("sand", tile_sand(44)), ("water_edge", tile_water(0)),
        ("frutal", tile_fruta()), ("frutal_vazio", tile_fruta_vazia()),
    ]
    cols = 8
    rows = math.ceil(len(tiles) / cols)
    sheet = Image.new("RGBA", (cols * T, rows * T), (0, 0, 0, 0))
    meta = {"tile": T, "cols": cols, "rows": rows, "names": []}
    solid = {"tree": 1, "rock": 1, "wall": 1, "roof": 1, "door": 1, "window": 1, "fence": 1, "sign": 1, "water_0": 1, "water_1": 1, "water_edge": 1, "frutal": 1, "frutal_vazio": 1}
    for i, (name, img) in enumerate(tiles):
        sheet.paste(img, ((i % cols) * T, (i // cols) * T))
        meta["names"].append({"name": name, "index": i, "solid": bool(solid.get(name, 0))})
    sheet.save(os.path.join(ASSETS, "tiles.png"))
    with open(os.path.join(ASSETS, "tiles.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=1)

    # personagens: heroi + NPCs (folhas 48x64: linhas=dirs, cols=frames)
    dirs = ["down", "up", "left"]
    frames = ["idle", "walk1", "walk2"]

    def folha_personagem(char_id):
        sh = Image.new("RGBA", (3 * T, 4 * T), (0, 0, 0, 0))
        for r, dname in enumerate(dirs):
            for c, fname in enumerate(frames):
                sh.paste(desenha_pessoa(char_id, dname, fname), (c * T, r * T))
        for c in range(3):  # direita = espelho da esquerda
            sh.paste(mirror_h(sh.crop((c * T, 2 * T, (c + 1) * T, 3 * T))), (c * T, 3 * T))
        return sh

    hero = folha_personagem("heroi")
    hero.save(os.path.join(ASSETS, "hero.png"))
    with open(os.path.join(ASSETS, "hero.json"), "w", encoding="utf-8") as f:
        json.dump({"w": T, "h": T, "rows": {"down": 0, "up": 1, "left": 2, "right": 3},
                   "cols": {"idle": 0, "walk1": 1, "walk2": 2}}, f, indent=1)

    npc_ids = ["velho_mares", "menina_lia", "guarda_pedro"]
    npcs_sheet = Image.new("RGBA", (3 * T, 4 * T * len(npc_ids)), (0, 0, 0, 0))
    for i, cid in enumerate(npc_ids):
        npcs_sheet.paste(folha_personagem(cid), (0, i * 4 * T))
    npcs_sheet.save(os.path.join(ASSETS, "npcs.png"))
    with open(os.path.join(ASSETS, "npcs.json"), "w", encoding="utf-8") as f:
        json.dump({"w": T, "h": T, "ids": npc_ids,
                   "rows": {"down": 0, "up": 1, "left": 2, "right": 3},
                   "cols": {"idle": 0, "walk1": 1, "walk2": 2}}, f, indent=1)

    make_orb().save(os.path.join(ASSETS, "orb.png"))
    make_potion().save(os.path.join(ASSETS, "potion.png"))
    print("OK: tiles.png, hero.png, orb.png, potion.png")

    # contacto sheet para QA
    prev = Image.new("RGBA", (cols * T * 3, (rows * T + 4 * T + 20) * 3), hx("30343c"))
    prev.paste(sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST), (0, 0))
    prev.paste(hero.resize((hero.width * 3, hero.height * 3), Image.NEAREST), (0, rows * T * 3 + 10))
    prev.paste(make_orb().resize((48, 48), Image.NEAREST), (200, rows * T * 3 + 10))
    prev.paste(make_potion().resize((48, 48), Image.NEAREST), (260, rows * T * 3 + 10))
    prev.save(os.path.join(ROOT, "tools", "preview_base.png"))
    print("OK: preview_base.png")

if __name__ == "__main__":
    main()