# -*- coding: utf-8 -*-
"""
Gera os fundos de batalha (pixel-art original, estilo GBA/DS) para
«Monstros de Auroria». Desenha a 240x135 e amplia 2x (NEAREST) para
480x270, dando o ar "crocante" coerente com os sprites de 16px.

Cenas:
  assets/battle/campo.png   — relva com arvoredo e ceu (normal/treinadores)
  assets/battle/caminho.png — caminho de terra com sebes (Estrada Verde)

Uso: python tools/make_battle_bg.py
"""
import os
import random
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESTINO = os.path.join(RAIZ, "assets", "battle")
os.makedirs(DESTINO, exist_ok=True)

W, H = 240, 135          # resolucao de desenho
HORIZONTE = 72           # linha do horizonte (comeco do chao)


def hx(s):
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def misturar(c0, c1, t):
    return tuple(int(c0[i] + (c1[i] - c0[i]) * t) for i in range(3))


def novoceu(px, rnd):
    """Ceu em gradiente (topo azul -> horizonte claro) + nuvens."""
    topo, hor = hx("6cb4e4"), hx("d4ecf8")
    for y in range(HORIZONTE):
        c = misturar(topo, hor, y / (HORIZONTE - 1))
        for x in range(W):
            px[x, y] = c
    # 3 nuvens (grupos de elipses com sombra por baixo)
    for (cx, cy, s) in ((34, 20, 1.0), (126, 13, 1.25), (196, 26, 0.85)):
        for (dx, dy, rx, ry) in ((-8, 2, 9, 4), (0, 0, 11, 5), (9, 2, 8, 4), (2, -3, 7, 3)):
            x0, y0 = int(cx + dx * s), int(cy + dy * s)
            for yy in range(-int(ry * s), int(ry * s) + 1):
                for xx in range(-int(rx * s), int(rx * s) + 1):
                    if (xx * xx) / (rx * s) ** 2 + (yy * yy) / (ry * s) ** 2 <= 1:
                        X, Y = x0 + xx, y0 + yy
                        if 0 <= X < W and 0 <= Y < HORIZONTE:
                            px[X, Y] = hx("f4f8fc") if yy < ry * s * 0.4 else hx("dce8f4")


def arvoredo(px, cor, cor_escura, cor_luz, y_base, rmin, rmax, n, rnd):
    """Faixa de copas de arvore ao longo do horizonte."""
    for i in range(n):
        cx = int(rnd.uniform(-6, W + 6))
        r = rnd.uniform(rmin, rmax)
        cy = y_base - rnd.uniform(0, 4)
        for yy in range(-int(r), int(r) + 1):
            for xx in range(-int(r), int(r) + 1):
                d = (xx * xx + yy * yy) / (r * r)
                if d <= 1.0:
                    X, Y = cx + xx, int(cy) + yy
                    if 0 <= X < W and 0 <= Y < HORIZONTE:
                        if d > 0.72:
                            px[X, Y] = cor_escura
                        elif yy < -r * 0.35 and rnd.random() < 0.5:
                            px[X, Y] = cor_luz
                        else:
                            px[X, Y] = cor


def chao_solido(px, cor_topo, cor_base, rnd, densidade=0.09, pontos=(), pontosc=()):
    """Chao com gradiente suave + granulado."""
    for y in range(HORIZONTE, H):
        t = (y - HORIZONTE) / (H - 1 - HORIZONTE)
        c = misturar(cor_topo, cor_base, t)
        for x in range(W):
            px[x, y] = c
    # granulado
    for _ in range(int(W * (H - HORIZONTE) * densidade)):
        x, y = rnd.randrange(W), rnd.randrange(HORIZONTE, H)
        px[x, y] = rnd.choice(pontos or (hx("68a444"),))
        if x + 1 < W:
            px[x + 1, y] = rnd.choice(pontosc or pontos or (hx("68a444"),))


def campo():
    img = Image.new("RGB", (W, H))
    px = img.load()
    rnd = random.Random(42)
    novoceu(px, rnd)
    # arvoredo ao horizonte: camada distante (nevoenta) + camada da frente
    arvoredo(px, hx("6a9a78"), hx("588468"), hx("7caa88"), HORIZONTE - 2, 7, 13, 16, rnd)
    arvoredo(px, hx("3a6a34"), hx("2c5428"), hx("4e8244"), HORIZONTE, 5, 10, 14, rnd)
    # chao de relva
    chao_solido(px, hx("84c458"), hx("6aa444"), rnd,
                densidade=0.10,
                pontos=(hx("68a444"), hx("5c9440")),
                pontosc=(hx("8cc858"), hx("79b84f")))
    # tufos de relva (tracos verticais curtos)
    for _ in range(90):
        x, y = rnd.randrange(W), rnd.randrange(HORIZONTE + 3, H - 2)
        for dy in range(3):
            px[x, y + dy] = hx("5c9440")
        px[x - 1 if x > 0 else x + 1, y + 1] = hx("68a444")
    # flores (2x2 com caule)
    cores_flor = (hx("e85858"), hx("f8d838"), hx("f8f8f8"), hx("e888c0"))
    for _ in range(14):
        x, y = rnd.randrange(2, W - 2), rnd.randrange(HORIZONTE + 4, H - 4)
        c = rnd.choice(cores_flor)
        for dx in (0, 1):
            for dy in (0, 1):
                px[x + dx, y + dy] = c
        px[x, y + 2] = hx("4a7a3c")
    # linha do horizonte
    for x in range(W):
        px[x, HORIZONTE] = hx("4a7a3c")
    return img


def caminho():
    img = Image.new("RGB", (W, H))
    px = img.load()
    rnd = random.Random(7)
    novoceu(px, rnd)
    arvoredo(px, hx("6a9a78"), hx("588468"), hx("7caa88"), HORIZONTE - 2, 6, 12, 14, rnd)
    # sebes ao horizonte (fileira de arbustos arredondados)
    for i in range(18):
        cx = int(i * (W / 17) + rnd.uniform(-4, 4))
        r = rnd.uniform(5, 8)
        cy = HORIZONTE - 2
        for yy in range(-int(r), int(r) + 1):
            for xx in range(-int(r), int(r) + 1):
                d = (xx * xx + yy * yy) / (r * r)
                if d <= 1.0:
                    X, Y = cx + xx, cy + yy
                    if 0 <= X < W and 0 <= Y < HORIZONTE:
                        px[X, Y] = hx("386a30") if d > 0.7 else (hx("5ca04c") if yy < -r * 0.4 else hx("4a8a40"))
    # chao de terra
    chao_solido(px, hx("d4ac74"), hx("b08850"), rnd,
                densidade=0.07,
                pontos=(hx("9a7444"), hx("a8804c")),
                pontosc=(hx("dcb880"), hx("c8a068")))
    # posas de relva nas bordas (esquerda e direita, mais largas em baixo)
    for _ in range(260):
        x = rnd.randrange(W)
        y = rnd.randrange(HORIZONTE, H)
        # probabilidade de relva decresce ao aproximar do centro
        centro = abs(x - W / 2) / (W / 2)
        base = 0.55 - centro * 0.45 + (y - HORIZONTE) / (H - HORIZONTE) * 0.25
        if rnd.random() < base:
            px[x, y] = rnd.choice((hx("79b84f"), hx("68a444"), hx("84c458")))
    # pedras cinzentas
    for _ in range(9):
        cx, cy = rnd.randrange(6, W - 6), rnd.randrange(HORIZONTE + 6, H - 4)
        r = rnd.uniform(1.5, 3)
        for yy in range(-int(r), int(r) + 1):
            for xx in range(-int(r), int(r) + 1):
                if xx * xx + yy * yy <= r * r:
                    X, Y = cx + xx, cy + yy
                    if 0 <= X < W and 0 <= Y < H:
                        px[X, Y] = hx("88887e") if yy > 0 else hx("a8a89c")
    # pegadas/cascalho escuro no caminho central
    for _ in range(40):
        x, y = rnd.randrange(W // 4, W * 3 // 4), rnd.randrange(HORIZONTE + 4, H - 2)
        px[x, y] = hx("9a7444")
    # linha do horizonte
    for x in range(W):
        px[x, HORIZONTE] = hx("8a6a3c")
    return img


def main():
    for nome, fn in (("campo", campo), ("caminho", caminho)):
        img = fn()
        img2 = img.resize((W * 2, H * 2), Image.NEAREST)
        img2.save(os.path.join(DESTINO, nome + ".png"))
        print("OK battle/" + nome + ".png (480x270)")


if __name__ == "__main__":
    main()