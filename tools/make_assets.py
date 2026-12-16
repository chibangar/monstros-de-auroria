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

# ---------------- heroi (ASCII art 16x16) ----------------
HPAL = {
    ".": None,
    "c": hx("3aa6a0"), "C": hx("2a7a76"),   # gorro teal
    "s": hx("f2c29a"), "S": hx("d29a72"),   # pele
    "h": hx("4a3226"),                       # cabelo
    "e": hx("22303a"),                       # olho
    "j": hx("3a56a8"), "J": hx("2a3e7c"),   # casaco
    "w": hx("f4f4f4"),                       # barra branca
    "p": hx("4c4c58"),                       # calcas
    "b": hx("7a4a26"),                       # botas
}

HERO = {
    "down_idle": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "...cCccccccCc...",
        "...cccccccccc...",
        "...hhsssssshh...",
        "...hssssssssh...",
        "....seessese....",
        "....ssssssss....",
        ".....sSSSSs.....",
        "...jjwjjwjj.....",
        "..sjjwjjwjjs....",
        "..sjjwwwwjjs....",
        "...jjjwwjjj.....",
        "....pp..pp......",
        "....bb..bb......",
    ],
    "down_walk1": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "...cCccccccCc...",
        "...cccccccccc...",
        "...hhsssssshh...",
        "...hssssssssh...",
        "....seessese....",
        "....ssssssss....",
        ".....sSSSSs.....",
        "...jjwjjwjj.....",
        "..sjjwjjwjjs....",
        "..sjjwwwwjjs....",
        "...jjjwwjjj.....",
        "....pppp........",
        "...bb..bb.......",
    ],
    "down_walk2": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "...cCccccccCc...",
        "...cccccccccc...",
        "...hhsssssshh...",
        "...hssssssssh...",
        "....seessese....",
        "....ssssssss....",
        ".....sSSSSs.....",
        "...jjwjjwjj.....",
        "..sjjwjjwjjs....",
        "..sjjwwwwjjs....",
        "...jjjwwjjj.....",
        "........pppp....",
        ".......bb..bb...",
    ],
    "up_idle": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "...cCccccccCc...",
        "...cccccccccc...",
        "...hhhhhhhhhh...",
        "...hhhhhhhhhh...",
        "....hhhhhhhh....",
        "....ssssssss....",
        ".....sSSSSs.....",
        "...jjjjjjjj.....",
        "..sjjjjjjjjs....",
        "..sjjwwwwjjs....",
        "...jjjwwjjj.....",
        "....pp..pp......",
        "....bb..bb......",
    ],
    "up_walk1": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "...cCccccccCc...",
        "...cccccccccc...",
        "...hhhhhhhhhh...",
        "...hhhhhhhhhh...",
        "....hhhhhhhh....",
        "....ssssssss....",
        ".....sSSSSs.....",
        "...jjjjjjjj.....",
        "..sjjjjjjjjs....",
        "..sjjwwwwjjs....",
        "...jjjwwjjj.....",
        "....pppp........",
        "...bb..bb.......",
    ],
    "up_walk2": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "...cCccccccCc...",
        "...cccccccccc...",
        "...hhhhhhhhhh...",
        "...hhhhhhhhhh...",
        "....hhhhhhhh....",
        "....ssssssss....",
        ".....sSSSSs.....",
        "...jjjjjjjj.....",
        "..sjjjjjjjjs....",
        "..sjjwwwwjjs....",
        "...jjjwwjjj.....",
        "........pppp....",
        ".......bb..bb...",
    ],
    "left_idle": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "..cccccccccc....",
        ".CCCCccccccc....",
        "..hhsssssshh....",
        "..hssssssssh....",
        "...seesssssh....",
        "...ssssssssh....",
        "....sSSSSss.....",
        "...jjwjjwjj.....",
        "..sjjwjjwjj.....",
        "..sjjwwwwjj.....",
        "...jjjwwjj......",
        "....pppp........",
        "...bbbb.........",
    ],
    "left_walk1": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "..cccccccccc....",
        ".CCCCccccccc....",
        "..hhsssssshh....",
        "..hssssssssh....",
        "...seesssssh....",
        "...ssssssssh....",
        "....sSSSSss.....",
        "...jjwjjwjj.....",
        "..sjjwjjwjj.....",
        "..sjjwwwwjj.....",
        "...jjjwwjj......",
        "...pp..pp.......",
        "..bb....bb......",
    ],
    "left_walk2": [
        "................",
        ".....cccccc.....",
        "....cccccccc....",
        "..cccccccccc....",
        ".CCCCccccccc....",
        "..hhsssssshh....",
        "..hssssssssh....",
        "...seesssssh....",
        "...ssssssssh....",
        "....sSSSSss.....",
        "...jjwjjwjj.....",
        "..sjjwjjwjj.....",
        "..sjjwwwwjj.....",
        "...jjjwwjj......",
        ".....pppp.......",
        "....bbbb........",
    ],
}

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
    ]
    cols = 8
    rows = math.ceil(len(tiles) / cols)
    sheet = Image.new("RGBA", (cols * T, rows * T), (0, 0, 0, 0))
    meta = {"tile": T, "cols": cols, "rows": rows, "names": []}
    solid = {"tree": 1, "rock": 1, "wall": 1, "roof": 1, "door": 1, "window": 1, "fence": 1, "sign": 1, "water_0": 1, "water_1": 1, "water_edge": 1}
    for i, (name, img) in enumerate(tiles):
        sheet.paste(img, ((i % cols) * T, (i // cols) * T))
        meta["names"].append({"name": name, "index": i, "solid": bool(solid.get(name, 0))})
    sheet.save(os.path.join(ASSETS, "tiles.png"))
    with open(os.path.join(ASSETS, "tiles.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=1)

    check_maps(HERO, 16, 16)
    dirs = ["down", "up", "left"]
    frames = ["idle", "walk1", "walk2"]
    hero = Image.new("RGBA", (3 * T, 4 * T), (0, 0, 0, 0))
    for r, dname in enumerate(dirs):
        for c, fname in enumerate(frames):
            img = ascii_to_img(HERO[f"{dname}_{fname}"], HPAL)
            hero.paste(img, (c * T, r * T))
    # direita = espelho da esquerda
    for c in range(3):
        hero.paste(mirror_h(hero.crop((c * T, 2 * T, (c + 1) * T, 3 * T))), (c * T, 3 * T))
    hero.save(os.path.join(ASSETS, "hero.png"))
    with open(os.path.join(ASSETS, "hero.json"), "w", encoding="utf-8") as f:
        json.dump({"w": T, "h": T, "rows": {"down": 0, "up": 1, "left": 2, "right": 3},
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