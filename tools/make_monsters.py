# -*- coding: utf-8 -*-
"""Sprites originais das 12 criaturas (frente + verso) — motor v2.
Designs icónicos estilo clássicos: proporções chibi, olhos grandes, sinais marcantes.
Saída: assets/monsters/<id>_front.png e <id>_back.png (32x32) + manifest.json."""
import json, math, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "monsters")
os.makedirs(OUT, exist_ok=True)
S = 32

def hx(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) + (255,)

def shade(col, f):
    r, g, b, a = col
    return (max(0, min(255, int(r * f))), max(0, min(255, int(g * f))), max(0, min(255, int(b * f))), a)

class Canvas:
    def __init__(self, size=S):
        self.px = [[None] * size for _ in range(size)]
        self.size = size

    def set(self, x, y, col):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.size and 0 <= y < self.size and col:
            self.px[y][x] = col

    def rect(self, x0, y0, x1, y1, col):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.set(x, y, col)

    def ellipse(self, cx, cy, rx, ry, col, rim=None):
        """Elipse limpa (sem ondulações). rim=cor do contorno."""
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if d <= 1:
                    if rim and d > 0.62:
                        self.set(x, y, rim)
                    elif col:
                        self.set(x, y, col)

    def tri(self, x0, y0, x1, y1, x2, y2, col):
        """Triângulo preenchido simples."""
        miny, maxy = int(min(y0, y1, y2)), int(max(y0, y1, y2))
        for y in range(miny, maxy + 1):
            xs = []
            pts = [(x0, y0), (x1, y1), (x2, y2)]
            for i in range(3):
                ax, ay = pts[i]; bx, by = pts[(i + 1) % 3]
                if (ay <= y < by) or (by <= y < ay):
                    xs.append(ax + (y - ay) * (bx - ax) / (by - ay))
            if len(xs) >= 2:
                for x in range(int(min(xs)), int(max(xs)) + 1):
                    self.set(x, y, col)

    def line(self, x0, y0, x1, y1, col, w=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
        for i in range(n + 1):
            t = i / n
            x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t
            for dx in range(-(w // 2), w - w // 2):
                for dy in range(-(w // 2), w - w // 2):
                    self.set(x + dx, y + dy, col)

    def to_img(self):
        img = Image.new("RGBA", (self.size, self.size), (0, 0, 0, 0))
        for y in range(self.size):
            for x in range(self.size):
                if self.px[y][x]:
                    img.putpixel((x, y), self.px[y][x])
        # contorno automático escuro à volta da silhueta
        edge = Image.new("RGBA", (self.size, self.size), (0, 0, 0, 0))
        outc = hx("20242e")
        for y in range(self.size):
            for x in range(self.size):
                if self.px[y][x]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.size and 0 <= ny < self.size and self.px[ny][nx]:
                        edge.putpixel((x, y), outc)
                        break
        return Image.alpha_composite(edge, img)

# ---------------- rosto grande e expressivo ----------------
def face(cv, cx, cy, s=1.0, estilo="feliz", sclera=hx("ffffff"), pup=hx("20242c"), boca_hx=None):
    """Olhos grandes (esclerótica + pupila + brilho), boca conforme estilo."""
    dx = 3.6 * s
    for ex in (cx - dx, cx + dx):
        cv.ellipse(ex, cy, 2.3 * s, 3.0 * s, sclera)
        cv.ellipse(ex, cy + 0.5 * s, 1.3 * s, 1.8 * s, pup)
        cv.set(ex - 0.8 * s, cy - 1.2 * s, hx("ffffff"))  # brilho
    if estilo == "zangado":
        # sobrancelhas inclinadas
        cv.line(cx - dx - 2.4 * s, cy - 4.2 * s, cx - dx + 1.6 * s, cy - 3.0 * s, pup, 1)
        cv.line(cx + dx + 2.4 * s, cy - 4.2 * s, cx + dx - 1.6 * s, cy - 3.0 * s, pup, 1)
    my = cy + 4.6 * s
    if estilo == "feliz":
        cv.line(cx - 1.6 * s, my, cx, my + 1.2 * s, pup, 1)
        cv.line(cx, my + 1.2 * s, cx + 1.6 * s, my, pup, 1)
    elif estilo == "presas":
        cv.line(cx - 2.0 * s, my, cx + 2.0 * s, my, pup, 1)
        cv.tri(cx - 1.6 * s, my, cx - 0.6 * s, my, cx - 1.1 * s, my + 1.8 * s, hx("ffffff"))
        cv.tri(cx + 1.6 * s, my, cx + 0.6 * s, my, cx + 1.1 * s, my + 1.8 * s, hx("ffffff"))
    elif estilo == "flat":
        cv.line(cx - 1.6 * s, my, cx + 1.6 * s, my, pup, 1)
    elif estilo == "sorriso_grande":
        cv.ellipse(cx, my, 2.2 * s, 1.6 * s, pup)
        cv.ellipse(cx, my - 0.4 * s, 1.4 * s, 0.9 * s, hx("e86478"))

# ---------------- sinais marcantes ----------------
def chama(cv, x, y, s=1.0, base=None, mid=None, top=None):
    """Chama em camadas (gota). base/mid/top cores."""
    base = base or hx("f06820"); mid = mid or hx("fca030"); top = top or hx("fde878")
    cv.ellipse(x, y, 3.0 * s, 4.2 * s, base)
    cv.ellipse(x, y + 0.6 * s, 2.0 * s, 3.0 * s, mid)
    cv.ellipse(x, y + 1.2 * s, 1.0 * s, 1.8 * s, top)
    cv.tri(x - 1.2 * s, y - 3.4 * s, x + 1.2 * s, y - 3.4 * s, x, y - 6.4 * s, base)

def folha(cv, x, y, rx, ry, ang, cor, vein):
    """Folha elíptica com nervo."""
    for t in range(-10, 11):
        a = math.radians(t * 9)
        px = x + math.cos(a) * rx * math.cos(ang) - math.sin(a) * ry * math.sin(ang)
        py = y + math.cos(a) * rx * math.sin(ang) + math.sin(a) * ry * math.cos(ang)
        cv.set(px, py, cor)
    # nervo
    cv.line(x - math.cos(ang) * rx * 0.8, y - math.sin(ang) * rx * 0.8,
            x + math.cos(ang) * rx * 0.8, y + math.sin(ang) * rx * 0.8, vein, 1)

def cristal(cv, x, y, h, w, cor, claro):
    """Cristal pontiagudo."""
    cv.tri(x - w, y, x + w, y, x, y - h, cor)
    cv.line(x, y - 1, x, y - h + 1, claro, 1)

def asa(cv, x, y, rx, ry, ang, cor, borda):
    for t in range(-12, 13):
        a = math.radians(t * 7.5)
        px = x + math.cos(a) * rx * math.cos(ang) - math.sin(a) * ry * math.sin(ang)
        py = y + math.cos(a) * rx * math.sin(ang) + math.sin(a) * ry * math.cos(ang)
        cv.set(px, py, cor)
    # nervuras da asa
    for t in (-8, 0, 8):
        a = math.radians(t * 7.5)
        cv.line(x, y, x + math.cos(a) * rx * 0.85, y + math.sin(a) * rx * 0.85, borda, 1)

# ---------------- espécies (composições v2) ----------------
def desenha(sp, view):
    cv = Canvas(S)
    back = view == "back"
    b, s, l = sp["b"], sp["s"], sp["l"]
    cx, cy = 16, 16
    estilo = sp.get("estilo", "feliz")

    if sp["id"] == "fagulha":  # raposito de fogo
        # cauda de chama grande à direita (por tras)
        chama(cv, cx + 10, cy + 2, 1.35)
        cv.ellipse(cx + 8.5, cy + 6, 3.2, 2.4, l, rim=shade(l, 0.75))  # penacho claro
        # corpo
        cv.ellipse(cx, cy + 6, 6.2, 5.2, b, rim=shade(b, 0.72))
        cv.ellipse(cx, cy + 7.5, 3.8, 3.4, l)
        # pernas
        cv.ellipse(cx - 3.4, cy + 11.5, 2.4, 2.0, shade(b, 0.85))
        cv.ellipse(cx + 3.4, cy + 11.5, 2.4, 2.0, shade(b, 0.85))
        # bracos
        cv.ellipse(cx - 6.4, cy + 4.5, 1.9, 2.8, shade(b, 0.9))
        cv.ellipse(cx + 6.4, cy + 4.5, 1.9, 2.8, shade(b, 0.9))
        # orelhas grandes
        cv.tri(cx - 6.5, cy - 6, cx - 1.5, cy - 9, cx - 5.5, cy - 14, b)
        cv.tri(cx + 6.5, cy - 6, cx + 1.5, cy - 9, cx + 5.5, cy - 14, b)
        cv.tri(cx - 5.8, cy - 11.5, cx - 4.2, cy - 11.5, cx - 5.2, cy - 13.8, shade(b, 0.55))
        cv.tri(cx + 5.8, cy - 11.5, cx + 4.2, cy - 11.5, cx + 5.2, cy - 13.8, shade(b, 0.55))
        # cabeca grande
        cv.ellipse(cx, cy - 4.5, 7.4, 6.4, b, rim=shade(b, 0.72))
        # focinho claro
        cv.ellipse(cx, cy - 1.5, 3.6, 2.6, l)
        cv.ellipse(cx, cy - 2.8, 0.9, 0.7, hx("20242c"))  # nariz
        if not back:
            face(cv, cx, cy - 5.5, 1.0, "presas")
        else:
            cv.line(cx - 2, cy - 6, cx + 2, cy - 6, shade(b, 0.8), 1)

    elif sp["id"] == "brasio":  # leao de fogo com juba de chamas
        # cauda
        chama(cv, cx + 10.5, cy + 4, 0.95)
        cv.line(cx + 7, cy + 7, cx + 10, cy + 5, shade(b, 0.8), 2)
        # corpo
        cv.ellipse(cx, cy + 6.5, 7.4, 6.0, b, rim=shade(b, 0.7))
        cv.ellipse(cx, cy + 8, 4.4, 3.8, l)
        cv.ellipse(cx - 4, cy + 12, 2.6, 2.2, shade(b, 0.8))
        cv.ellipse(cx + 4, cy + 12, 2.6, 2.2, shade(b, 0.8))
        cv.ellipse(cx - 7.2, cy + 5, 2.2, 3.2, shade(b, 0.88))
        cv.ellipse(cx + 7.2, cy + 5, 2.2, 3.2, shade(b, 0.88))
        # juba de chamas à volta da cabeca (volumosa)
        for ang in range(0, 360, 30):
            a = math.radians(ang)
            jx = cx + math.cos(a) * 9.2
            jy = (cy - 5) + math.sin(a) * 8.2
            chama(cv, jx, jy, 0.7)
        # cabeca
        cv.ellipse(cx, cy - 5, 6.4, 5.6, b, rim=shade(b, 0.7))
        cv.ellipse(cx, cy - 2.2, 3.2, 2.3, l)
        cv.ellipse(cx, cy - 3.2, 1.0, 0.8, hx("20242c"))
        if not back:
            face(cv, cx, cy - 6, 0.95, "presas")
        else:
            chama(cv, cx, cy - 10.5, 0.7)  # crista dorsal visivel de tras

    elif sp["id"] == "aquari":  # axolote de agua
        # cauda nadadeira
        cv.ellipse(cx + 8, cy + 7, 3.6, 2.8, sp["g"], rim=shade(sp["g"], 0.7))
        # corpo
        cv.ellipse(cx, cy + 6, 6.0, 5.4, b, rim=shade(b, 0.72))
        cv.ellipse(cx, cy + 7.5, 3.6, 3.2, l)
        cv.ellipse(cx - 3.2, cy + 11.5, 2.3, 1.9, shade(b, 0.85))
        cv.ellipse(cx + 3.2, cy + 11.5, 2.3, 1.9, shade(b, 0.85))
        cv.ellipse(cx - 6.2, cy + 4.5, 1.8, 2.6, shade(b, 0.9))
        cv.ellipse(cx + 6.2, cy + 4.5, 1.8, 2.6, shade(b, 0.9))
        # branquias (3 de cada lado)
        for i, (dy, ln) in enumerate([(-4.5, 4.5), (-1.5, 5.5), (1.5, 4.5)]):
            cv.ellipse(cx - 7.5, cy - 5 + dy, 1.4, 1.0, sp["g"], rim=shade(sp["g"], 0.65))
            cv.ellipse(cx + 7.5, cy - 5 + dy, 1.4, 1.0, sp["g"], rim=shade(sp["g"], 0.65))
            cv.line(cx - 6.5, cy - 5 + dy, cx - 6.5 - ln * 0.4, cy - 5 + dy - 1.5, sp["G"], 1)
            cv.line(cx + 6.5, cy - 5 + dy, cx + 6.5 + ln * 0.4, cy - 5 + dy - 1.5, sp["G"], 1)
        # cabeca grande
        cv.ellipse(cx, cy - 5, 7.0, 6.0, b, rim=shade(b, 0.72))
        if not back:
            face(cv, cx, cy - 5.5, 1.05, "sorriso_grande")
        else:
            cv.ellipse(cx, cy - 6, 3.4, 2.4, shade(b, 0.9))

    elif sp["id"] == "caracaua":  # tartaruga de casco espinhado (v3: casco com placas, cabeca grande expressiva)
        # pernas e cauda (com garras)
        for lx in (-5.5, 5.5):
            cv.ellipse(cx + lx, cy + 10, 2.4, 2.2, b, rim=shade(b, 0.65))
            cv.tri(cx + lx - 1.6, cy + 12.4, cx + lx + 1.6, cy + 12.4, cx + lx, cy + 14.2, shade(b, 0.6))
        cv.ellipse(cx + 9.5, cy + 6, 2.2, 1.6, b, rim=shade(b, 0.65))
        # casco: domo com bordo escuro e parte de cima clara
        cv.ellipse(cx, cy + 4, 10.0, 7.2, shade(sp["C"], 0.55))
        cv.ellipse(cx, cy + 3.4, 9.0, 6.2, sp["C"])
        cv.ellipse(cx, cy + 2.6, 7.8, 5.0, shade(sp["c"], 1.05))
        # placas hexagonais ao centro
        for px_, py_ in ((-4.2, 1.5), (0, 3.4), (4.2, 1.5)):
            cv.ellipse(cx + px_, cy + py_, 2.6, 2.2, shade(sp["c"], 0.9), rim=shade(sp["C"], 0.6))
        cv.ellipse(cx - 1.5, cy - 0.5, 1.4, 1.0, shade(sp["c"], 1.2))  # brilho
        # espinhos na borda do casco
        for ex in (-7, -2.5, 2.5, 7):
            cv.tri(cx + ex - 1.2, cy - 2.5, cx + ex + 1.2, cy - 2.5, cx + ex, cy - 5.5, shade(sp["C"], 0.75))
        # cabeca grande ligada ao casco (nao flutua)
        cv.ellipse(cx - 8.6, cy - 2.0, 5.6, 5.0, b, rim=shade(b, 0.65))
        cv.ellipse(cx - 5.2, cy + 0.5, 3.0, 2.6, shade(b, 0.9))  # pescoco
        if not back:
            face(cv, cx - 9.0, cy - 2.6, 0.85, "sorriso_grande")
            cv.ellipse(cx - 6.2, cy - 0.8, 0.9, 0.6, hx("f0a0b0"))  # bochecha
        else:
            cv.line(cx - 11.0, cy - 2.0, cx - 6.6, cy - 2.0, shade(b, 0.75), 1)

    elif sp["id"] == "folhito":  # rebento de folha
        # broto na cabeca
        cv.line(cx, cy - 9, cx, cy - 13, sp["v"], 2)
        folha(cv, cx - 3.4, cy - 13.5, 3.4, 1.9, -0.5, sp["V"], sp["v"])
        folha(cv, cx + 3.4, cy - 13.5, 3.4, 1.9, 0.5, sp["V"], sp["v"])
        # corpo
        cv.ellipse(cx, cy + 6, 6.0, 5.4, b, rim=shade(b, 0.72))
        cv.ellipse(cx, cy + 7.5, 3.6, 3.2, l)
        cv.ellipse(cx - 3.2, cy + 11.5, 2.3, 1.9, shade(b, 0.85))
        cv.ellipse(cx + 3.2, cy + 11.5, 2.3, 1.9, shade(b, 0.85))
        cv.ellipse(cx - 6.2, cy + 4.5, 1.8, 2.6, shade(b, 0.9))
        cv.ellipse(cx + 6.2, cy + 4.5, 1.8, 2.6, shade(b, 0.9))
        # cauda folha
        folha(cv, cx + 8, cy + 7, 2.8, 1.6, 0.6, sp["V"], sp["v"])
        # cabeca grande
        cv.ellipse(cx, cy - 4.5, 6.8, 6.0, b, rim=shade(b, 0.72))
        if not back:
            face(cv, cx, cy - 5, 1.05, "feliz")
        else:
            cv.line(cx - 2, cy - 9.5, cx + 2, cy - 9.5, shade(b, 0.8), 1)

    elif sp["id"] == "tronqueira":  # besta de folha com chifres de ramos
        # cauda de cipó
        for i in range(6):
            cv.set(cx + 8 + i, cy + 6 + math.sin(i * 0.8) * 2.5, sp["v"])
        folha(cv, cx + 14, cy + 4, 2.6, 1.5, 0.4, sp["V"], sp["v"])
        # corpo grande
        cv.ellipse(cx, cy + 6.5, 8.0, 6.8, b, rim=shade(b, 0.7))
        cv.ellipse(cx, cy + 8, 4.8, 4.2, l)
        cv.ellipse(cx - 4.5, cy + 12.5, 2.8, 2.3, shade(b, 0.8))
        cv.ellipse(cx + 4.5, cy + 12.5, 2.8, 2.3, shade(b, 0.8))
        cv.ellipse(cx - 8, cy + 4.5, 2.4, 3.4, shade(b, 0.88))
        cv.ellipse(cx + 8, cy + 4.5, 2.4, 3.4, shade(b, 0.88))
        # vincas no peito
        cv.line(cx - 4, cy + 6, cx - 1, cy + 9, sp["v"], 1)
        cv.line(cx + 4, cy + 6, cx + 1, cy + 9, sp["v"], 1)
        # chifres de ramos grossos ligados a cabeca, com folhas nas pontas
        for sgn in (-1, 1):
            cv.line(cx + sgn * 3, cy - 8, cx + sgn * 5.5, cy - 13, sp["n"], 3)
            cv.line(cx + sgn * 4.2, cy - 10.5, cx + sgn * 7, cy - 11.5, sp["n"], 2)
            folha(cv, cx + sgn * 5.8, cy - 13.8, 2.4, 1.5, sgn * 0.5, sp["V"], sp["v"])
            folha(cv, cx + sgn * 7.6, cy - 11.8, 1.9, 1.2, sgn * 0.9, sp["V"], sp["v"])
        # cabeca
        cv.ellipse(cx, cy - 5, 6.8, 5.8, b, rim=shade(b, 0.7))
        cv.ellipse(cx, cy - 2.4, 3.0, 2.0, l)
        cv.ellipse(cx, cy - 3.2, 0.9, 0.7, hx("20242c"))
        if not back:
            face(cv, cx, cy - 6, 0.95, "presas")
        else:
            cv.line(cx - 2, cy - 8, cx + 2, cy - 8, shade(b, 0.8), 1)

    elif sp["id"] == "zumbinho":  # abelha redonda
        # asas (2 por lado, transparentes)
        for sgn in (-1, 1):
            cv.ellipse(cx + sgn * 7, cy - 1, 3.0, 5.0, sp["g"])
            cv.ellipse(cx + sgn * 6, cy + 4, 2.2, 3.4, sp["G"])
        # corpo
        cv.ellipse(cx, cy + 5, 6.4, 6.0, b, rim=shade(b, 0.7))
        # faixas pretas
        cv.ellipse(cx, cy + 3, 6.0, 1.5, sp["s"])
        cv.ellipse(cx, cy + 8, 5.2, 1.4, sp["s"])
        # cabeca grande
        cv.ellipse(cx, cy - 5.5, 5.8, 5.2, b, rim=shade(b, 0.7))
        # antenas
        for sgn in (-1, 1):
            cv.line(cx + sgn * 2, cy - 10, cx + sgn * 4, cy - 14, sp["s"], 1)
            cv.ellipse(cx + sgn * 4.4, cy - 14.6, 1.2, 1.2, sp["s"])
        if not back:
            face(cv, cx, cy - 6, 0.95, "feliz")
        else:
            cv.line(cx - 2, cy - 8, cx + 2, cy - 8, shade(b, 0.8), 1)
        # pezsitos
        cv.ellipse(cx - 2.4, cy + 11.5, 1.6, 1.3, sp["s"])
        cv.ellipse(cx + 2.4, cy + 11.5, 1.6, 1.3, sp["s"])

    elif sp["id"] == "vespaio":  # vespa afiada
        # asas maiores (2 pares)
        for sgn in (-1, 1):
            cv.ellipse(cx + sgn * 7.5, cy - 3, 3.2, 5.6, sp["g"])
            cv.ellipse(cx + sgn * 6.5, cy + 3, 2.4, 3.8, sp["G"])
        # abdomen afilado com faixas
        cv.ellipse(cx, cy + 6, 5.4, 6.2, b, rim=shade(b, 0.7))
        cv.ellipse(cx, cy + 3.5, 5.0, 1.8, sp["s"])
        cv.ellipse(cx, cy + 7.5, 4.2, 1.7, sp["s"])
        cv.tri(cx - 1.6, cy + 11.5, cx + 1.6, cy + 11.5, cx, cy + 15, sp["s"])  # ferrao
        # torax
        cv.ellipse(cx, cy - 1, 4.6, 3.8, shade(b, 0.92), rim=shade(b, 0.7))
        # cabeca
        cv.ellipse(cx, cy - 7, 5.2, 4.8, b, rim=shade(b, 0.7))
        # antenas inclinadas
        for sgn in (-1, 1):
            cv.line(cx + sgn * 2, cy - 11, cx + sgn * 5.5, cy - 15, sp["s"], 1)
            cv.set(cx + sgn * 6, cy - 15.5, sp["s"])
        if not back:
            face(cv, cx, cy - 7.5, 0.9, "zangado")
        else:
            cv.line(cx - 2, cy - 9, cx + 2, cy - 9, shade(b, 0.8), 1)

    elif sp["id"] == "rochoso":  # golem de pedra (v3: contraste alto, cara marcada)
        # corpo de rocha clara com sombras
        cv.ellipse(cx, cy + 5, 9.0, 7.4, shade(b, 1.15), rim=shade(b, 0.5))
        cv.ellipse(cx, cy + 6, 5.0, 4.2, shade(l, 1.05))  # placa do peito
        # rachas grossas e escuras
        cv.line(cx - 6, cy + 2, cx - 4, cy + 6, sp["r"], 2)
        cv.line(cx - 4, cy + 6, cx - 5.5, cy + 9, sp["r"], 2)
        cv.line(cx + 5, cy + 3, cx + 6.5, cy + 7, sp["r"], 2)
        cv.line(cx + 1, cy + 9, cx + 3, cy + 11, sp["r"], 2)
        # bracos com punhos e dedos marcados
        cv.ellipse(cx - 10, cy + 3, 3.0, 4.2, shade(b, 1.0), rim=shade(b, 0.5))
        cv.ellipse(cx + 10, cy + 3, 3.0, 4.2, shade(b, 1.0), rim=shade(b, 0.5))
        cv.line(cx - 11.4, cy + 4.5, cx - 8.6, cy + 4.5, sp["r"], 1)
        cv.line(cx + 8.6, cy + 4.5, cx + 11.4, cy + 4.5, sp["r"], 1)
        # pernas
        cv.rect(cx - 5, cy + 11, cx - 2, cy + 14, shade(b, 0.75))
        cv.rect(cx + 2, cy + 11, cx + 5, cy + 14, shade(b, 0.75))
        # cabeca bloco
        cv.ellipse(cx, cy - 6, 6.4, 5.4, shade(b, 1.2), rim=shade(b, 0.5))
        cv.line(cx - 3, cy - 10, cx + 1, cy - 9, sp["r"], 1)
        if not back:
            face(cv, cx, cy - 6, 0.95, "zangado", sclera=hx("f8d040"), pup=hx("201408"))
            # boca de rocha com dentes
            cv.line(cx - 2.5, cy - 1.2, cx + 2.5, cy - 1.2, sp["r"], 1)
            cv.set(cx - 1.5, cy - 0.3, sp["r"])
            cv.set(cx + 0.5, cy - 0.3, sp["r"])
            cv.set(cx + 2.0, cy - 0.5, sp["r"])
        else:
            cv.line(cx - 3, cy - 7, cx + 3, cy - 7, shade(b, 0.8), 1)
            cv.line(cx - 2, cy - 4, cx + 2, cy - 4, shade(b, 0.8), 1)

    elif sp["id"] == "rochedor":  # golem de cristal (v3: contraste alto + cristais vivos)
        cv.ellipse(cx, cy + 5, 9.0, 7.4, shade(b, 1.15), rim=shade(b, 0.5))
        cv.ellipse(cx, cy + 6, 5.0, 4.2, shade(l, 1.05))
        cv.line(cx - 6, cy + 2, cx - 4, cy + 6, sp["r"], 2)
        cv.line(cx + 5, cy + 3, cx + 6.5, cy + 7, sp["r"], 2)
        cv.ellipse(cx - 10, cy + 3, 3.0, 4.2, shade(b, 1.0), rim=shade(b, 0.5))
        cv.ellipse(cx + 10, cy + 3, 3.0, 4.2, shade(b, 1.0), rim=shade(b, 0.5))
        cv.rect(cx - 5, cy + 11, cx - 2, cy + 14, shade(b, 0.75))
        cv.rect(cx + 2, cy + 11, cx + 5, cy + 14, shade(b, 0.75))
        # cristais nosombros e cabeca
        cristal(cv, cx - 8.5, cy - 1, 6, 2.2, sp["y"], sp["Y"])
        cristal(cv, cx + 8.5, cy - 1, 6, 2.2, sp["y"], sp["Y"])
        cristal(cv, cx - 4, cy - 10, 5, 1.8, sp["y"], sp["Y"])
        cristal(cv, cx + 4, cy - 10, 5, 1.8, sp["y"], sp["Y"])
        cv.ellipse(cx, cy - 6, 6.4, 5.4, shade(b, 1.2), rim=shade(b, 0.5))
        if not back:
            face(cv, cx, cy - 6, 0.95, "zangado", sclera=hx("f8d040"), pup=hx("201408"))
            cv.line(cx - 2.5, cy - 1.2, cx + 2.5, cy - 1.2, sp["r"], 1)
        else:
            cv.line(cx - 3, cy - 7, cx + 3, cy - 7, shade(b, 0.8), 1)

    elif sp["id"] == "ventinho":  # passaro alegre (v3: pose dinamica, asa de cima e de baixo)
        # cauda curta para tras (2 penas)
        cv.ellipse(cx + 6.5, cy + 10.0, 3.2, 1.7, sp["s"])
        cv.ellipse(cx + 8.2, cy + 11.8, 2.3, 1.3, shade(sp["s"], 0.85))
        # corpo
        cv.ellipse(cx, cy + 5, 6.0, 5.8, b, rim=shade(b, 0.68))
        cv.ellipse(cx, cy + 6.5, 3.6, 3.6, l)
        # asa de CIMA (esquerda, levantada) com ponta clara
        cv.ellipse(cx - 6.8, cy - 1.0, 4.8, 2.4, b, rim=shade(b, 0.62))
        cv.ellipse(cx - 9.0, cy - 2.4, 2.6, 1.5, shade(b, 1.15))
        cv.line(cx - 4.2, cy - 0.6, cx - 9.2, cy - 2.0, sp["s"], 1)
        # asa de BAIXO (direita, abaixada)
        cv.ellipse(cx + 6.8, cy + 7.2, 4.4, 2.2, shade(b, 0.92), rim=shade(b, 0.62))
        cv.ellipse(cx + 8.8, cy + 8.6, 2.4, 1.4, shade(b, 1.08))
        cv.line(cx + 4.2, cy + 6.8, cx + 9.2, cy + 8.2, sp["s"], 1)
        # crista em leque (3 penas)
        for i, sgn in enumerate((-1, 0, 1)):
            cv.ellipse(cx + sgn * 2.5, cy - 12.2 + abs(sgn) * 1.2, 1.3, 2.8, sp["c"] if i == 1 else b)
        # cabeca
        cv.ellipse(cx, cy - 5.5, 5.8, 5.2, b, rim=shade(b, 0.68))
        # bico
        cv.tri(cx - 1.7, cy - 3.6, cx + 1.7, cy - 3.6, cx, cy - 1.0, sp["o"])
        if not back:
            face(cv, cx, cy - 6.4, 0.9, "feliz")
            cv.ellipse(cx - 3.8, cy - 3.4, 1.0, 0.7, hx("f8b8c0"))  # bochecha
            cv.ellipse(cx + 3.8, cy - 3.4, 1.0, 0.7, hx("f8b8c0"))
        else:
            cv.ellipse(cx, cy - 6.0, 2.8, 2.2, shade(b, 0.9))
        # pezas
        cv.line(cx - 2, cy + 10.5, cx - 2, cy + 12.5, sp["o"], 1)
        cv.line(cx + 2, cy + 10.5, cx + 2, cy + 12.5, sp["o"], 1)

    elif sp["id"] == "tempesta":  # ave da tempestade
        # asas grandes em camadas
        for sgn in (-1, 1):
            cv.ellipse(cx + sgn * 9, cy + 1, 5.4, 3.0, b, rim=shade(b, 0.65))
            cv.ellipse(cx + sgn * 7, cy + 4, 4.0, 2.2, sp["s"])
            cv.line(cx + sgn * 5, cy, cx + sgn * 12, cy - 1, shade(b, 1.15), 1)
            cv.line(cx + sgn * 6, cy + 2.5, cx + sgn * 11, cy + 2, sp["l"], 1)
        # cauda em forcado
        cv.tri(cx - 3, cy + 10, cx + 3, cy + 10, cx, cy + 14.5, sp["s"])
        cv.tri(cx - 1, cy + 10, cx + 1, cy + 10, cx, cy + 13, shade(b, 1.1))
        # corpo
        cv.ellipse(cx, cy + 5, 6.2, 6.2, b, rim=shade(b, 0.68))
        cv.ellipse(cx, cy + 6.5, 3.4, 3.8, l)
        # V branco no peito (distintivo vs ventinho)
        cv.line(cx - 2.6, cy + 3.2, cx, cy + 6.4, sp["l"], 1)
        cv.line(cx + 2.6, cy + 3.2, cx, cy + 6.4, sp["l"], 1)
        # crista varrida para tras
        for sgn in (-1, 1):
            cv.tri(cx + sgn * 1, cy - 10, cx + sgn * 6, cy - 13.5, cx + sgn * 2.5, cy - 8.5, sp["s"])
        # cabeca
        cv.ellipse(cx, cy - 5.5, 5.8, 5.2, b, rim=shade(b, 0.68))
        # bico curvo
        cv.tri(cx - 1.8, cy - 4, cx + 1.8, cy - 4, cx, cy - 1, sp["o"])
        cv.set(cx, cy - 1.4, shade(sp["o"], 0.7))
        if not back:
            face(cv, cx, cy - 6.5, 0.9, "zangado")
        else:
            cv.ellipse(cx, cy - 6, 2.8, 2.2, shade(b, 0.9))
        # garras
        cv.line(cx - 2.2, cy + 10.5, cx - 2.2, cy + 12.5, sp["o"], 1)
        cv.line(cx - 3.2, cy + 12.5, cx - 1.2, cy + 12.5, sp["o"], 1)
        cv.line(cx + 2.2, cy + 10.5, cx + 2.2, cy + 12.5, sp["o"], 1)
        cv.line(cx + 1.2, cy + 12.5, cx + 3.2, cy + 12.5, sp["o"], 1)

    return cv.to_img()

# paletas por especie
P = {
    "fagulha":   dict(b=hx("f08030"), s=hx("c85818"), l=hx("f8e4c0"), g=None, G=None, v=None, V=None, c=None, o=None, r=None, y=None, Y=None, n=None, estilo="presas"),
    "brasio":    dict(b=hx("d84820"), s=hx("a83010"), l=hx("f8c890"), g=None, G=None, v=None, V=None, c=None, o=None, r=None, y=None, Y=None, n=None, estilo="presas"),
    "aquari":    dict(b=hx("58a8e8"), s=hx("3878c0"), l=hx("d8f0f8"), g=hx("88d0f0"), G=hx("58b0e0"), v=None, V=None, c=None, o=None, r=None, y=None, Y=None, n=None, estilo="sorriso_grande"),
    "caracaua":  dict(b=hx("58a0d8"), s=hx("3878b0"), l=hx("c8e8f8"), g=None, G=None, v=None, V=None, c=hx("e8c888"), o=None, r=None, y=None, Y=None, n=None, estilo="feliz"),
    "folhito":   dict(b=hx("68c050"), s=hx("489838"), l=hx("e0f4c0"), g=None, G=None, v=hx("389030"), V=hx("58b848"), c=None, o=None, r=None, y=None, Y=None, n=None, estilo="feliz"),
    "tronqueira":dict(b=hx("3c9040"), s=hx("286828"), l=hx("a8d080"), g=None, G=None, v=hx("489030"), V=hx("68b048"), c=None, o=None, r=None, y=None, Y=None, n=hx("c8a058"), estilo="presas"),
    "zumbinho":  dict(b=hx("f8c820"), s=hx("383018"), l=hx("f8e898"), g=hx("cdeef8"), G=hx("a8d8ec"), v=None, V=None, c=None, o=None, r=None, y=None, Y=None, n=None, estilo="feliz"),
    "vespaio":   dict(b=hx("f0a018"), s=hx("2c2410"), l=hx("f8d878"), g=hx("e4ccf4"), G=hx("c8a8e0"), v=None, V=None, c=None, o=None, r=None, y=None, Y=None, n=None, estilo="zangado"),
    "rochoso":   dict(b=hx("98989e"), s=hx("6c6c74"), l=hx("c0c0c6"), g=None, G=None, v=None, V=None, c=None, o=None, r=hx("48484e"), y=None, Y=None, n=None, estilo="zangado"),
    "rochedor":  dict(b=hx("88909c"), s=hx("5c6470"), l=hx("b0b8c4"), g=None, G=None, v=None, V=None, c=None, o=None, r=hx("404854"), y=hx("7ce8f8"), Y=hx("d8faff"), n=None, estilo="zangado"),
    "ventinho":  dict(b=hx("78b8e8"), s=hx("5090c8"), l=hx("f0f8ff"), g=None, G=None, v=None, V=None, c=hx("4888c0"), o=hx("f8a830"), r=None, y=None, Y=None, n=None, estilo="feliz"),
    "tempesta":  dict(b=hx("4c6ca4"), s=hx("32497c"), l=hx("e4eaf6"), g=None, G=None, v=None, V=None, c=None, o=hx("f8c040"), r=None, y=None, Y=None, n=None, estilo="zangado"),
}
# cores extra usadas直接 nas funcoes: caracaua usa sp["C"]/sp["c"]
P["caracaua"]["C"] = hx("a87838"); P["caracaua"]["c"] = hx("e8c888")

TIPOS = {"fagulha": "fogo", "brasio": "fogo", "aquari": "agua", "caracaua": "agua",
         "folhito": "planta", "tronqueira": "planta", "zumbinho": "inseto", "vespaio": "inseto",
         "rochoso": "pedra", "rochedor": "pedra", "ventinho": "voador", "tempesta": "voador"}

def main():
    manifest = []
    for sid, pal in P.items():
        sp = dict(id=sid, **pal)
        front = desenha(sp, "front")
        back = desenha(sp, "back")
        front.save(os.path.join(OUT, f"{sid}_front.png"))
        back.save(os.path.join(OUT, f"{sid}_back.png"))
        manifest.append({"id": sid, "tipo": TIPOS[sid]})
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=1)

    # contact sheet para QA
    import math as _m
    ids = list(P.keys())
    cols = 6
    rows = _m.ceil(len(ids) * 2 / cols)
    cell = S * 2
    sheet = Image.new("RGBA", (cols * cell + 8, rows * cell + 8), hx("3a3e48"))
    for i, sid in enumerate(ids):
        for v, view in enumerate(("front", "back")):
            sp = dict(id=sid, **P[sid])
            img = desenha(sp, view).resize((cell, cell), Image.NEAREST)
            x = 4 + ((i * 2 + v) % cols) * cell
            y = 4 + ((i * 2 + v) // cols) * cell
            sheet.paste(img, (x, y), img)
    sheet.save(os.path.join(ROOT, "tools", "preview_monsters.png"))
    print("OK v2:", len(ids), "especies")

if __name__ == "__main__":
    main()