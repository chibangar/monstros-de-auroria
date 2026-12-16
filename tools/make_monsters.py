# -*- coding: utf-8 -*-
"""Gera sprites originais de 12 criaturas (frente + verso) para o jogo. Motor parametrico de pixel-art."""
import json, math, os, random
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "monsters")
os.makedirs(OUT, exist_ok=True)
S = 32  # tamanho do sprite

def hx(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) + (255,)

def shade(col, f):
    r, g, b, a = col
    return (max(0, min(255, int(r * f))), max(0, min(255, int(g * f))), max(0, min(255, int(b * f))), a)

def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(4))

class Canvas:
    def __init__(self, size=S):
        self.px = [[None] * size for _ in range(size)]
        self.size = size

    def set(self, x, y, col):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.size and 0 <= y < self.size and col:
            self.px[y][x] = col

    def rect(self, x0, y0, x1, y1, col):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.set(x, y, col)

    def ellipse(self, cx, cy, rx, ry, col, fill=True):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if (fill and d <= 1) or (not fill and d <= 1 and d > 0.55):
                    self.set(x, y, col)

    def blob(self, cx, cy, rx, ry, col, wob=0.12, seed=0):
        rng = random.Random(seed)
        ph = [rng.uniform(0, 6.28) for _ in range(3)]
        for y in range(int(cy - ry - 2), int(cy + ry + 3)):
            for x in range(int(cx - rx - 2), int(cx + rx + 3)):
                ang = math.atan2(y - cy, x - cx)
                d = math.hypot((x - cx) / rx, (y - cy) / ry)
                w = 1 + wob * (math.sin(ang * 3 + ph[0]) * 0.5 + math.sin(ang * 5 + ph[1]) * 0.3 + math.sin(ang * 2 + ph[2]) * 0.2)
                if d <= w:
                    self.set(x, y, col)

    def to_img(self, outline=hx("23252e")):
        img = Image.new("RGBA", (self.size, self.size), (0, 0, 0, 0))
        for y in range(self.size):
            for x in range(self.size):
                if self.px[y][x]:
                    img.putpixel((x, y), self.px[y][x])
        # contorno automatico
        edge = Image.new("RGBA", (self.size, self.size), (0, 0, 0, 0))
        for y in range(self.size):
            for x in range(self.size):
                if self.px[y][x]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.size and 0 <= ny < self.size and self.px[ny][nx]:
                        edge.putpixel((x, y), outline)
                        break
        base = Image.alpha_composite(edge, img)
        return base

# ---------------- pecas ----------------
def draw_eyes(cv, x1, x2, y, style="big", col=None, pupil=hx("1c1e26")):
    for x in (x1, x2):
        if style == "big":
            cv.rect(x, y, x + 2, y + 3, hx("ffffff"))
            cv.rect(x + (1 if x == x1 else 0), y + 1, x + (1 if x == x1 else 1) + 1, y + 2, pupil)
            cv.set(x + (0 if x == x1 else 2), y, hx("ffffff"))
        elif style == "spark":
            cv.rect(x, y, x + 1, y + 2, pupil)
            cv.set(x, y, hx("ffffff"))
        elif style == "angry":
            cv.rect(x, y + 1, x + 2, y + 2, pupil)
            cv.set(x, y, col or pupil)

def draw_mouth(cv, cx, y, style="smile"):
    if style == "smile":
        cv.set(cx - 1, y, hx("1c1e26")); cv.set(cx, y + 1, hx("1c1e26")); cv.set(cx + 1, y, hx("1c1e26"))
    elif style == "fang":
        cv.set(cx - 1, y, hx("1c1e26")); cv.set(cx, y, hx("1c1e26")); cv.set(cx + 1, y, hx("1c1e26"))
        cv.set(cx - 1, y + 1, hx("ffffff")); cv.set(cx + 1, y + 1, hx("ffffff"))
    elif style == "flat":
        cv.rect(cx - 1, y, cx + 1, y, hx("1c1e26"))

def tail_flame(cv, x, y, s=1.0):
    for i, (dx, dy, r) in enumerate([(0, 0, 3), (1, -2, 2.4), (0, -4, 1.8), (-1, -6, 1.2)]):
        cv.ellipse(x + dx * s, y + dy * s, r * s, (r + 1) * s, hx("f08030") if i % 2 == 0 else hx("fcca30"))
    cv.ellipse(x, y, 1.4 * s, 1.8 * s, hx("fff3b0"))

def tail_leaf(cv, x, y, col=hx("48a048")):
    cv.blob(x, y, 3.4, 2.2, col, 0.2, seed=5)
    cv.set(x - 1, y, shade(col, 0.7)); cv.set(x + 1, y, shade(col, 0.7)); cv.set(x, y - 1, shade(col, 1.25))

def tail_tip(cv, x, y, col, up=True):
    d = -1 if up else 1
    for i in range(4):
        cv.ellipse(x + i, y + d * i * 1.4, 2.2 - i * 0.3, 2.0 - i * 0.3, col)

def ears_pointy(cv, cx, cy, rx, col, inner=None):
    for s in (-1, 1):
        ex = cx + s * (rx - 2)
        cv.blob(ex, cy - 5, 2.4, 4.2, col, 0.05, seed=int(ex))
        if inner:
            cv.ellipse(ex, cy - 4.5, 1.1, 2.2, inner)

def ears_round(cv, cx, cy, rx, col):
    for s in (-1, 1):
        cv.ellipse(cx + s * (rx - 2), cy - 4, 2.8, 2.8, col)

def horn(cv, cx, cy, col=hx("e8d8b0")):
    for i in range(4):
        cv.ellipse(cx, cy - 6 - i, 1.6 - i * 0.3, 1.4, col)

def wings_small(cv, cx, cy, col):
    for s in (-1, 1):
        cv.blob(cx + s * 8, cy - 1, 4.5, 2.6, col, 0.15, seed=int(cx + s))
        cv.blob(cx + s * 7, cy + 1, 3.0, 1.8, shade(col, 1.2), 0.1, seed=3)

def wings_bug(cv, cx, cy, col):
    for s in (-1, 1):
        cv.ellipse(cx + s * 7, cy - 3, 4.0, 6.0, col)
        cv.ellipse(cx + s * 7, cy - 3, 4.0, 6.0, None, fill=False)
        cv.blob(cx + s * 6, cy + 2, 2.6, 3.4, shade(col, 1.25), 0.1, seed=7)

def pattern_spots(cv, cx, cy, rx, ry, col, n=5, seed=1):
    rng = random.Random(seed)
    for _ in range(n):
        a = rng.uniform(0, 6.28); r = rng.uniform(0.2, 0.8)
        x = int(cx + math.cos(a) * rx * r); y = int(cy + math.sin(a) * ry * r)
        cv.ellipse(x, y, rng.uniform(1, 2), rng.uniform(1, 2), col)

def pattern_stripes(cv, cx, cy, rx, ry, col, n=3):
    for i in range(n):
        y = int(cy - ry * 0.5 + i * ry * 0.55)
        for x in range(int(cx - rx * 0.8), int(cx + rx * 0.8)):
            if cv.px[y][x] and cv.px[y][x][:3] != (0, 0, 0):
                cv.set(x, y, col)

def legs(cv, cx, y, spread=4, col=None, h=3):
    for s in (-1, 1):
        cv.rect(cx + s * spread - 1, y, cx + s * spread + 1, y + h, col or hx("23252e"))

def belly(cv, cx, cy, rx, ry, col):
    cv.ellipse(cx, cy + ry * 0.25, rx * 0.62, ry * 0.6, col)

# ---------------- especies ----------------
# cada especie: nome, tipo, cores, corpo, extras
SPECIES = [
    dict(id="fagulha", tipo="fogo", base=hx("f08030"), secund=hx("fcca30"), barriga=hx("f8e0c0"),
         corpo="quadrupede", orelhas="pointy", cauda="flame", olho="spark", boca="fang", padrao=None),
    dict(id="brasio", tipo="fogo", base=hx("d05028"), secund=hx("f08030"), barriga=hx("f8d0a0"),
         corpo="quadrupede_grande", orelhas="chamas", cauda="flame", olho="big", boca="fang", padrao="listras",
         chamas=True, juba=True),
    dict(id="aquari", tipo="agua", base=hx("4890d8"), secund=hx("68b8e8"), barriga=hx("c8e8f8"),
         corpo="quadrupede", orelhas="nadadeiras", cauda="cola", olho="big", boca="smile", padrao=None, casco=True),
    dict(id="caracaua", tipo="agua", base=hx("3868b0"), secund=hx("5890d0"), barriga=hx("a8d0e8"),
         corpo="tartaruga", orelhas=None, cauda="cola", olho="big", boca="smile", padrao=None, casco=True, espinhos=True),
    dict(id="folhito", tipo="planta", base=hx("58b050"), secund=hx("88d068"), barriga=hx("d8f0b8"),
         corpo="bipede", orelhas="folha", cauda="folha", olho="big", boca="smile", padrao=None),
    dict(id="tronqueira", tipo="planta", base=hx("388840"), secund=hx("58a850"), barriga=hx("b8e098"),
         corpo="bipede_grande", orelhas="folhas", cauda="folha", olho="angry", boca="fang", padrao="manchas"),
    dict(id="zumbinho", tipo="inseto", base=hx("f0c830"), secund=hx("383028"), barriga=hx("f8e8a0"),
         corpo="inseto", orelhas="antenas", cauda="sting", olho="big", boca="flat", padrao="listras", asas="bug"),
    dict(id="vespaio", tipo="inseto", base=hx("e0a020"), secund=hx("302820"), barriga=hx("f0d888"),
         corpo="inseto", orelhas="antenas", cauda="sting", olho="angry", boca="fang", padrao="listras", asas="bug2"),
    dict(id="rochoso", tipo="pedra", base=hx("a0a0a8"), secund=hx("787880"), barriga=hx("c0c0c8"),
         corpo="golem", orelhas=None, cauda=None, olho="angry", boca="flat", padrao="rachas"),
    dict(id="rochedor", tipo="pedra", base=hx("888890"), secund=hx("606068"), barriga=hx("a8a8b0"),
         corpo="golem", orelhas="cristas", cauda=None, olho="big", boca="flat", padrao="rachas", cristais=True),
    dict(id="ventinho", tipo="voador", base=hx("88b8e0"), secund=hx("e8f0f8"), barriga=hx("ffffff"),
         corpo="ave", orelhas="penacho", cauda="pencauda", olho="big", boca="beak", padrao=None, asas="ave"),
    dict(id="tempesta", tipo="voador", base=hx("5878a8"), secund=hx("a8c0e0"), barriga=hx("e0e8f0"),
         corpo="ave", orelhas="penacho", cauda="pencauda", olho="angry", boca="beak", padrao=None, asas="ave2"),
]

def draw_species(sp, view="front"):
    cv = Canvas(S)
    base, sec, bel = sp["base"], sp["secund"], sp["barriga"]
    cx, cy = 16, 18
    corpo = sp["corpo"]
    back = view == "back"

    if corpo == "quadrupede":
        cv.blob(cx, cy + 2, 9, 6.5, base, 0.08, seed=hash(sp["id"]) % 100)
        cv.blob(cx - 7, cy - 4, 5.5, 5, shade(base, 1.08), 0.1, seed=7)  # cabeca
        belly(cv, cx + 1, cy + 3, 8, 6, bel)
        legs(cv, cx, cy + 7, 5, shade(base, 0.75))
        if not back:
            draw_eyes(cv, cx - 10, cx - 5, cy - 5, sp["olho"])
            draw_mouth(cv, cx - 8, cy - 1, sp["boca"])
        if sp.get("casco"):
            # casco em domo com borda escura e padrao de escamas
            cv.ellipse(cx + 3, cy + 1, 6.6, 4.6, shade(sec, 0.5))
            cv.ellipse(cx + 3, cy, 6.0, 4.0, sec)
            cv.ellipse(cx + 3, cy, 6.0, 4.0, None, fill=False)
            for (sx, sy) in [(cx, cy - 1), (cx + 4, cy - 2), (cx + 2, cy + 2), (cx + 6, cy + 1)]:
                cv.ellipse(sx, sy, 1.7, 1.3, shade(sec, 1.3))
                cv.ellipse(sx, sy, 1.7, 1.3, None, fill=False)
            cv.blob(cx - 2, cy - 1, 1.6, 1.2, shade(sec, 1.2), 0.1, seed=8)  # coleira do casco
        if sp["orelhas"] == "pointy": ears_pointy(cv, cx - 7, cy - 4, 5, base, shade(base, 0.8))
        if sp["orelhas"] == "nadadeiras":
            cv.blob(cx - 12, cy - 6, 2.4, 1.5, sec, 0.1, seed=2)
            cv.blob(cx - 4, cy - 9, 1.5, 2.4, sec, 0.1, seed=3)
            cv.blob(cx - 8, cy - 9, 1.4, 2.0, shade(sec, 1.15), 0.1, seed=4)
    elif corpo == "quadrupede_grande":
        cv.blob(cx + 1, cy + 3, 10.5, 7.5, base, 0.1, seed=11)
        cv.blob(cx - 8, cy - 4, 7, 6, shade(base, 1.06), 0.1, seed=13)
        belly(cv, cx + 2, cy + 4, 9, 7, bel)
        legs(cv, cx, cy + 9, 6, shade(base, 0.7))
        if sp.get("juba"):  # juba de chamas à volta da cabeca
            for ang in [2.4, 2.9, 3.4, 3.9, 4.4, 4.9]:
                jx = cx - 8 + math.cos(ang) * 7.5
                jy = cy - 4 + math.sin(ang) * 6.5
                cv.blob(jx, jy, 1.8, 2.4, hx("f08030") if int(ang * 10) % 2 else hx("fc6030"), 0.2, seed=int(ang * 100))
            if back:  # crista dorsal visivel de tras
                for i in range(5):
                    bx = cx - 4 + i * 3
                    by = cy - 4 - math.sin(i / 4 * math.pi) * 3
                    cv.blob(bx, by, 1.5, 2.2 + math.sin(i) * 0.5, hx("fc6030"), 0.2, seed=70 + i)
                    cv.blob(bx, by + 1, 0.9, 1.2, hx("fcca30"), 0.1, seed=80 + i)
        if sp.get("chamas"):
            for i, (dx, dy) in enumerate([(-2, -11), (3, -12), (7, -10)]):
                cv.ellipse(cx + dx, cy + dy, 1.8, 2.6, hx("f08030") if i % 2 else hx("fc6030"))
                cv.ellipse(cx + dx, cy + dy + 1, 1.0, 1.3, hx("fcca30"))
        if sp["orelhas"] == "chamas":
            cv.blob(cx - 14, cy - 8, 1.8, 2.6, hx("f08030"), 0.2, seed=4)
            cv.blob(cx - 3, cy - 11, 1.6, 2.4, hx("fc6030"), 0.2, seed=5)
        if not back:
            draw_eyes(cv, cx - 12, cx - 6, cy - 6, sp["olho"])
            draw_mouth(cv, cx - 9, cy - 1, sp["boca"])
        if sp.get("padrao") == "listras":
            pattern_stripes(cv, cx + 2, cy + 2, 9, 6, shade(base, 0.72), 3)
    elif corpo == "tartaruga":
        # pernas e cauda primeiro (por tras do casco)
        legs(cv, cx - 2, cy + 8, 8, shade(base, 0.65), 3)
        cv.blob(cx + 10, cy + 5, 2.2, 1.6, shade(base, 1.15), 0.1, seed=20)  # cauda
        # casco em domo com borda clara
        cv.ellipse(cx, cy + 3, 10.5, 6.5, shade(sec, 0.55))
        cv.ellipse(cx, cy + 1, 10, 7, shade(base, 0.8))
        cv.ellipse(cx, cy, 9, 6, sec)
        cv.ellipse(cx, cy, 9, 6, None, fill=False)
        # padrao hexagonal do casco
        for (hx0, hy0) in [(cx - 4, cy - 2), (cx + 2, cy - 3), (cx - 1, cy + 2), (cx + 5, cy + 1), (cx - 6, cy + 2)]:
            cv.ellipse(hx0, hy0, 2.2, 1.8, shade(sec, 1.25))
            cv.ellipse(hx0, hy0, 2.2, 1.8, None, fill=False)
        # cabeca distinta (cor mais clara, fora do casco)
        cv.blob(cx - 11, cy - 2, 5, 4.4, shade(base, 1.3), 0.08, seed=21)
        cv.ellipse(cx - 11, cy - 2, 5, 4.4, None, fill=False)
        if back:
            cv.set(cx - 13, cy - 2, shade(base, 0.9)); cv.set(cx - 9, cy - 2, shade(base, 0.9))
        else:
            draw_eyes(cv, cx - 14, cx - 9, cy - 4, sp["olho"])
            draw_mouth(cv, cx - 12, cy, sp["boca"])
        if sp.get("espinhos"):
            for i in range(4):
                cv.set(cx - 6 + i * 4, cy - 7, hx("e8e0d0")); cv.set(cx - 6 + i * 4, cy - 8, hx("c8c0b0"))
    elif corpo == "bipede":
        cv.blob(cx, cy + 3, 7.5, 7, base, 0.1, seed=23)
        cv.blob(cx, cy - 6, 6.5, 5.5, shade(base, 1.08), 0.1, seed=25)  # cabeca grande
        belly(cv, cx, cy + 4, 6, 5.5, bel)
        legs(cv, cx, cy + 9, 4, shade(base, 0.75))
        # bracos
        for s in (-1, 1):
            cv.blob(cx + s * 8, cy + 2, 2.0, 3.2, shade(base, 0.95), 0.1, seed=27 + s)
        if sp["orelhas"] == "folha":
            cv.blob(cx, cy - 13, 2.2, 3.4, hx("48a048"), 0.25, seed=29)
            cv.set(cx, cy - 11, shade(hx("48a048"), 0.7))
        if not back:
            draw_eyes(cv, cx - 4, cx + 2, cy - 7, sp["olho"])
            draw_mouth(cv, cx - 1, cy - 3, sp["boca"])
    elif corpo == "bipede_grande":
        cv.blob(cx, cy + 4, 9.5, 8, base, 0.12, seed=31)
        cv.blob(cx, cy - 7, 8, 6.5, shade(base, 1.06), 0.1, seed=33)
        belly(cv, cx, cy + 5, 7.5, 6.5, bel)
        legs(cv, cx, cy + 11, 5, shade(base, 0.7))
        for s in (-1, 1):
            cv.blob(cx + s * 10.5, cy + 2, 2.6, 4.0, shade(base, 0.95), 0.1, seed=35 + s)
        if sp["orelhas"] == "folhas":
            for s in (-1, 1):
                cv.blob(cx + s * 5, cy - 13, 2.6, 3.6, hx("48a048"), 0.25, seed=37 + s)
            cv.blob(cx, cy - 15, 2.0, 2.8, hx("68c058"), 0.2, seed=39)
        if not back:
            draw_eyes(cv, cx - 5, cx + 3, cy - 8, sp["olho"])
            draw_mouth(cv, cx - 1, cy - 4, sp["boca"])
        if sp.get("padrao") == "manchas":
            pattern_spots(cv, cx, cy + 3, 8, 7, shade(base, 0.75), 5, seed=41)
    elif corpo == "inseto":
        cv.blob(cx, cy + 3, 8, 6, base, 0.1, seed=43)
        cv.blob(cx - 8, cy - 3, 5, 4.5, shade(base, 1.1), 0.1, seed=45)
        if sp.get("padrao") == "listras":
            pattern_stripes(cv, cx + 1, cy + 3, 7, 5, sp["secund"], 3)
        if not back:
            draw_eyes(cv, cx - 11, cx - 6, cy - 4, sp["olho"])
        if sp["orelhas"] == "antenas":
            for s in (-1, 1):
                for i in range(4):
                    cv.set(cx - 8 + s * (1 + i * 0.7), cy - 8 - i * 1.3, shade(base, 0.7))
                cv.set(cx - 8 + s * 3.5, cy - 13, sp["secund"])
        asas = sp.get("asas")
        if asas == "bug": wings_bug(cv, cx, cy - 2, hx("c8e8f8"))
        if asas == "bug2": wings_bug(cv, cx, cy - 2, hx("e8c8f0"))
        legs(cv, cx, cy + 8, 5, shade(base, 0.7))
    elif corpo == "golem":
        # corpo rochoso angular (pouca ondulacao)
        cv.blob(cx, cy + 3, 10, 8, base, 0.05, seed=47)
        cv.blob(cx, cy - 7, 7, 5.5, shade(base, 1.12), 0.04, seed=49)
        # peito mais claro (placa)
        cv.blob(cx, cy + 4, 5.5, 4.5, shade(base, 1.2), 0.06, seed=48)
        # bracos separados do corpo com sombra de ligacao
        for s in (-1, 1):
            cv.blob(cx + s * 8, cy + 1, 2.6, 3.4, shade(base, 0.7), 0.08, seed=50)
            cv.blob(cx + s * 11.5, cy + 2, 3.2, 4.4, shade(base, 0.95), 0.08, seed=51 + s)
        legs(cv, cx, cy + 10, 5, shade(base, 0.6), 4)
        if sp.get("padrao") == "rachas":
            for (x0, y0) in [(cx - 6, cy), (cx + 4, cy + 5), (cx - 3, cy + 8), (cx + 6, cy - 3)]:
                for i in range(4):
                    cv.set(x0 + i, y0 + (i % 2), shade(base, 0.55))
        if sp.get("cristais"):
            for (dx, dy) in [(-6, -10), (0, -12), (6, -9)]:
                cv.ellipse(cx + dx, cy + dy, 1.8, 2.8, hx("88d8e8"))
                cv.set(cx + dx, cy + dy - 2, hx("d0f4f8")); cv.set(cx + dx - 1, cy + dy + 1, hx("58a8c0"))
        if sp["orelhas"] == "cristas":
            for i in range(3):
                cv.blob(cx - 4 + i * 4, cy - 12 + (i % 2) * 2, 1.4, 2.2, shade(base, 0.72), 0.05, seed=52 + i)
        # rosto sempre visivel (frente e verso tem nuca, mas com marcas)
        if not back:
            draw_eyes(cv, cx - 5, cx + 2, cy - 9, "big", pupil=hx("f0c040"))
            cv.rect(cx - 3, cy - 4, cx + 3, cy - 4, shade(base, 0.5))  # boca de fenda
            cv.set(cx - 4, cy - 5, shade(base, 0.5)); cv.set(cx + 4, cy - 5, shade(base, 0.5))
        else:
            cv.rect(cx - 4, cy - 8, cx + 4, cy - 7, shade(base, 0.8))
            cv.rect(cx - 3, cy - 5, cx + 3, cy - 5, shade(base, 0.8))
    elif corpo == "ave":
        cv.blob(cx, cy + 3, 7.5, 6.5, base, 0.1, seed=53)
        cv.blob(cx, cy - 6, 5.5, 5, shade(base, 1.1), 0.1, seed=55)
        belly(cv, cx, cy + 4, 5.5, 5, bel)
        legs(cv, cx, cy + 8, 3, hx("e0a030"), 3)
        asas = sp.get("asas")
        colw = sec if asas == "ave" else shade(base, 1.2)
        for s in (-1, 1):
            cv.blob(cx + s * 8, cy + 1, 4.6, 3.0, colw, 0.15, seed=57 + s)
            cv.blob(cx + s * 7, cy + 3, 3.2, 2.0, shade(colw, 0.85), 0.1, seed=59 + s)
        if sp["orelhas"] == "penacho":
            for i in range(3):
                cv.blob(cx - 1 + i * 1.5, cy - 11 - i, 1.2, 2.0, sec, 0.1, seed=61 + i)
        if not back:
            draw_eyes(cv, cx - 3, cx + 1, cy - 7, sp["olho"])
            # bico
            cv.set(cx - 1, cy - 4, hx("e0a030")); cv.set(cx, cy - 4, hx("e0a030")); cv.set(cx + 1, cy - 4, hx("c88820"))
            cv.set(cx, cy - 3, hx("c88820"))
    # caudas
    if sp["cauda"] == "flame":
        tail_flame(cv, cx + 10, cy + 3)
    elif sp["cauda"] == "folha":
        tail_leaf(cv, cx + 9, cy + 4)
    elif sp["cauda"] == "cola":
        for i in range(5):
            cv.ellipse(cx + 9 + i, cy + 4 + i * 0.8, 2.2 - i * 0.3, 1.8 - i * 0.2, shade(base, 1.0))
    elif sp["cauda"] == "sting":
        for i in range(4):
            cv.set(cx + 8 + i, cy + 5 - i * 0.5, shade(base, 0.8))
        cv.set(cx + 12, cy + 3, hx("e05050")); cv.set(cx + 12, cy + 4, hx("e05050"))
    elif sp["cauda"] == "pencauda":
        for i in range(4):
            cv.blob(cx + 8 + i * 1.2, cy + 2 + i, 2.4 - i * 0.4, 1.4, sec, 0.1, seed=63 + i)

    img = cv.to_img()
    if back:
        img = img  # verso ja desenhado sem olhos
    return img

def main():
    manifest = []
    for sp in SPECIES:
        front = draw_species(sp, "front")
        back = draw_species(sp, "back")
        front.save(os.path.join(OUT, f"{sp['id']}_front.png"))
        back.save(os.path.join(OUT, f"{sp['id']}_back.png"))
        manifest.append({"id": sp["id"], "tipo": sp["tipo"]})
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=1)

    # contact sheet QA
    cols = 6
    rows = math.ceil(len(SPECIES) * 2 / cols)
    cell = S * 2
    sheet = Image.new("RGBA", (cols * cell + 8, rows * cell + 8), hx("3a3e48"))
    for i, sp in enumerate(SPECIES):
        for v, view in enumerate(("front", "back")):
            img = draw_species(sp, view).resize((cell, cell), Image.NEAREST)
            x = 4 + ((i * 2 + v) % cols) * cell
            y = 4 + ((i * 2 + v) // cols) * cell
            sheet.paste(img, (x, y), img)
    sheet.save(os.path.join(ROOT, "tools", "preview_monsters.png"))
    print("OK:", len(SPECIES), "especies ->", OUT)

if __name__ == "__main__":
    main()