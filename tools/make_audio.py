# -*- coding: utf-8 -*-
"""Sintetiza SFX e musicas chiptune (WAV 44.1kHz mono 16-bit) com numpy. Sem downloads."""
import math, os, random, wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "sfx")
MUS = os.path.join(ROOT, "assets", "music")
os.makedirs(OUT, exist_ok=True)
os.makedirs(MUS, exist_ok=True)
SR = 44100

NOTES = {}
for i, name in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]):
    for octv in range(1, 7):
        NOTES[f"{name}{octv}"] = 440.0 * 2 ** ((i - 9) / 12 + (octv - 4))

def env_ads(n, a=0.005, d=0.05, s=0.6, r=0.05, sr=SR):
    e = np.ones(n)
    na, nd, nr = int(a * sr), int(d * sr), int(r * sr)
    ns = max(0, n - na - nd - nr)
    e = np.concatenate([np.linspace(0, 1, na, endpoint=False),
                        np.linspace(1, s, nd, endpoint=False),
                        np.full(ns, s),
                        np.linspace(s, 0, nr)])[:n]
    return e

def tone(freq, dur, kind="square", vol=0.5, **ads):
    n = int(dur * SR)
    t = np.arange(n) / SR
    if kind == "square":
        w = np.sign(np.sin(2 * np.pi * freq * t)) * 0.6
    elif kind == "triangle":
        w = 2 * np.abs(2 * ((freq * t) % 1) - 1) - 1
    elif kind == "saw":
        w = 2 * ((freq * t) % 1) - 1
    elif kind == "sine":
        w = np.sin(2 * np.pi * freq * t)
    else:  # noise
        rng = np.random.default_rng(42)
        w = rng.uniform(-1, 1, n)
    # lowpass simples para tirar a dureza do square
    if kind in ("square", "saw"):
        alpha = min(1.0, 6000 / (freq + 1))
        y = np.zeros(n); acc = 0.0
        for i in range(n):
            acc += alpha * (w[i] - acc)
            y[i] = acc
        w = y
    return w * env_ads(n, **ads) * vol

def sweep(f0, f1, dur, kind="square", vol=0.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.linspace(f0, f1, n)
    ph = 2 * np.pi * np.cumsum(f) / SR
    if kind == "square":
        w = np.sign(np.sin(ph)) * 0.6
    elif kind == "sine":
        w = np.sin(ph)
    else:
        w = 2 * np.abs(2 * ((np.cumsum(f) / SR) % 1) - 1) - 1
    alpha = min(1.0, 6000 / (f.mean() + 1))
    y = np.zeros(n); acc = 0.0
    for i in range(n):
        acc += alpha * (w[i] - acc)
        y[i] = acc
    return y * env_ads(n, r=min(0.03, dur / 3)) * vol

def noise_burst(dur, vol=0.4, lp=0.3):
    n = int(dur * SR)
    rng = np.random.default_rng(7)
    w = rng.uniform(-1, 1, n)
    y = np.zeros(n); acc = 0.0
    for i in range(n):
        acc += lp * (w[i] - acc)
        y[i] = acc
    return y * env_ads(n, a=0.002, r=dur * 0.7) * vol

def place(track, sig, at_sec):
    i = int(at_sec * SR)
    j = min(len(track), i + len(sig))
    track[i:j] += sig[: j - i]

def mix(*sigs):
    n = max(len(s) for s in sigs)
    out = np.zeros(n)
    for s in sigs:
        out[:len(s)] += s
    return out

def save(path, track):
    peak = np.max(np.abs(track)) or 1
    track = track / peak * 0.88
    # fade nas pontas
    f = min(int(0.008 * SR), len(track) // 4)
    track[:f] *= np.linspace(0, 1, f)
    track[-f:] *= np.linspace(1, 0, f)
    data = (track * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(data.tobytes())
    print("OK", os.path.basename(path), f"{len(track)/SR:.2f}s")

# ---------------- SFX ----------------
def make_sfx():
    # menu blip
    save(os.path.join(OUT, "blip.wav"), tone(NOTES["E5"], 0.06, "square", 0.35, r=0.02))
    # menu selecionar
    t = np.zeros(int(0.14 * SR))
    place(t, tone(NOTES["C5"], 0.06, "square", 0.35, r=0.01), 0)
    place(t, tone(NOTES["G5"], 0.08, "square", 0.35, r=0.03), 0.06)
    save(os.path.join(OUT, "select.wav"), t)
    # cancelar
    t = np.zeros(int(0.14 * SR))
    place(t, tone(NOTES["G4"], 0.06, "square", 0.3, r=0.01), 0)
    place(t, tone(NOTES["C4"], 0.08, "square", 0.3, r=0.03), 0.06)
    save(os.path.join(OUT, "cancel.wav"), t)
    # encounter: alarme ascendente
    t = np.zeros(int(0.5 * SR))
    for i, nme in enumerate(["C4", "E4", "G4", "C5", "E5"]):
        place(t, tone(NOTES[nme], 0.09, "square", 0.4, r=0.02), i * 0.08)
    place(t, sweep(300, 1800, 0.18, "square", 0.25), 0.4)
    save(os.path.join(OUT, "encounter.wav"), t)
    # golpe basico
    save(os.path.join(OUT, "hit.wav"), mix(noise_burst(0.12, 0.5, 0.5), sweep(500, 180, 0.1, "square", 0.3)))
    # golpe super-efetivo
    t = np.zeros(int(0.3 * SR))
    place(t, noise_burst(0.16, 0.6, 0.6), 0)
    place(t, sweep(900, 200, 0.16, "saw", 0.35), 0.02)
    place(t, tone(NOTES["C6"], 0.1, "square", 0.25, r=0.05), 0.14)
    save(os.path.join(OUT, "hit_crit.wav"), t)
    # fraquejar (dano pouco efetivo)
    save(os.path.join(OUT, "hit_weak.wav"), sweep(300, 150, 0.18, "triangle", 0.4))
    # desmaio
    save(os.path.join(OUT, "faint.wav"), sweep(600, 90, 0.5, "triangle", 0.45))
    # lancar esfera
    save(os.path.join(OUT, "throw.wav"), sweep(250, 900, 0.22, "sine", 0.4))
    # chacoalho da esfera
    save(os.path.join(OUT, "shake.wav"), mix(tone(NOTES["A4"], 0.05, "square", 0.3, r=0.02), noise_burst(0.04, 0.15, 0.8)))
    # captura sucesso
    t = np.zeros(int(0.7 * SR))
    for i, nme in enumerate(["C5", "E5", "G5", "C6"]):
        place(t, tone(NOTES[nme], 0.14, "square", 0.35, r=0.06), i * 0.12)
    save(os.path.join(OUT, "captured.wav"), t)
    # captura falhou
    t = np.zeros(int(0.4 * SR))
    place(t, tone(NOTES["G4"], 0.12, "square", 0.35, r=0.04), 0)
    place(t, tone(NOTES["D4"], 0.2, "square", 0.35, r=0.1), 0.14)
    save(os.path.join(OUT, "escaped.wav"), t)
    # vitoria
    t = np.zeros(int(1.2 * SR))
    seq = [("C5", 0.12), ("C5", 0.12), ("C5", 0.12), ("C5", 0.3), ("A#4", 0.12), ("C5", 0.4)]
    at = 0.0
    for nme, d in seq:
        place(t, tone(NOTES[nme], d, "square", 0.4, r=0.05), at)
        place(t, tone(NOTES[nme] / 2, d, "triangle", 0.3, r=0.05), at)
        at += d + 0.02
    save(os.path.join(OUT, "victory.wav"), t)
    # level up
    t = np.zeros(int(0.8 * SR))
    for i, nme in enumerate(["C4", "E4", "G4", "C5", "E5", "G5", "C6"]):
        place(t, tone(NOTES[nme], 0.1, "square", 0.32, r=0.03), i * 0.09)
    save(os.path.join(OUT, "levelup.wav"), t)
    # cura
    t = np.zeros(int(0.9 * SR))
    for i, nme in enumerate(["E5", "G5", "B5", "E6"]):
        place(t, tone(NOTES[nme], 0.2, "sine", 0.35, r=0.1), i * 0.16)
    save(os.path.join(OUT, "heal.wav"), t)
    # passo (pe)
    save(os.path.join(OUT, "step.wav"), noise_burst(0.03, 0.12, 0.4))
    # agua
    save(os.path.join(OUT, "splash.wav"), mix(noise_burst(0.2, 0.3, 0.25), sweep(800, 300, 0.15, "sine", 0.2)))

# ---------------- Musica ----------------
def seq_track(notes, bpm=120, kind="square", vol=0.3, gain=1.0):
    """notes: lista de (nota ou None, duracao em beats). Devolve track mono."""
    beat = 60.0 / bpm
    total = sum(d for _, d in notes) * beat
    t = np.zeros(int((total + 0.3) * SR))
    at = 0.0
    for nme, d in notes:
        dur = d * beat
        if nme:
            sig = tone(NOTES[nme], dur * 0.92, kind, vol * gain, a=0.004, d=0.03, s=0.7, r=0.03)
            place(t, sig, at)
        at += dur
    return t

def drums(t, bpm=120, pattern="kick_hat"):
    beat = 60.0 / bpm
    n = len(t)
    i = 0
    step = 0
    while i * beat / 2 < n / SR:
        at = i * beat / 2
        if pattern == "kick_hat":
            if step % 4 == 0:
                place(t, sweep(120, 45, 0.12, "sine", 0.5), at)
            if step % 2 == 1:
                place(t, noise_burst(0.04, 0.12, 0.9), at)
        step += 1; i += 1
    return t

def bass_line(notes_seq, bpm=120):
    return seq_track(notes_seq, bpm, "triangle", 0.42)

def make_music():
    rng = random.Random(3)
    # --- Vila (calma, maior) ---
    melody = [("E5", 1), ("G5", 1), ("A5", 2), ("G5", 1), ("E5", 1), ("D5", 2),
              ("E5", 1), ("G5", 1), ("A5", 1), ("B5", 1), ("A5", 2), ("E5", 2),
              ("C5", 1), ("D5", 1), ("E5", 2), ("D5", 1), ("C5", 1), ("A4", 2),
              ("G4", 1), ("A4", 1), ("B4", 2), ("C5", 2), ("D5", 2), ("E5", 2)]
    bpm = 104
    lead = seq_track(melody, bpm, "square", 0.22)
    bass = bass_line([("C3", 2), ("G2", 2), ("A2", 2), ("E3", 2)] * 3, bpm)
    t = np.zeros(max(len(lead), len(bass)))
    t[:len(lead)] += lead; t[:len(bass)] += bass * 0.8
    drums(t, bpm)
    save(os.path.join(MUS, "vila.wav"), t)

    # --- Estrada (aventura, menor) ---
    melody = [("A4", 1), ("C5", 1), ("E5", 2), ("D5", 1), ("C5", 1), ("B4", 2),
              ("A4", 1), ("B4", 1), ("C5", 2), ("E5", 1), ("D5", 1), ("C5", 2),
              ("G4", 1), ("A4", 1), ("B4", 2), ("C5", 1), ("B4", 1), ("A4", 2),
              ("E5", 1), ("D5", 1), ("C5", 1), ("B4", 1), ("A4", 4)]
    bpm = 132
    lead = seq_track(melody, bpm, "square", 0.2)
    bass = bass_line([("A2", 1), ("A2", 1), ("E3", 1), ("A2", 1), ("F2", 1), ("F2", 1), ("C3", 1), ("C3", 1)] * 3, bpm)
    t = np.zeros(max(len(lead), len(bass)))
    t[:len(lead)] += lead; t[:len(bass)] += bass * 0.85
    drums(t, bpm)
    save(os.path.join(MUS, "estrada.wav"), t)

    # --- Batalha (tenso, rapido) ---
    melody = [("E5", 0.5), ("E5", 0.5), ("G5", 1), ("A5", 0.5), ("B5", 0.5), ("A5", 1), ("G5", 0.5), ("E5", 0.5),
              ("D5", 1), ("E5", 0.5), ("F#5", 0.5), ("G5", 2), ("E5", 0.5), ("D5", 0.5), ("B4", 1), ("A4", 0.5), ("B4", 0.5), ("C5", 1), ("B4", 1),
              ("E5", 0.5), ("E5", 0.5), ("G5", 1), ("A5", 0.5), ("B5", 0.5), ("C6", 1), ("B5", 0.5), ("A5", 0.5),
              ("G5", 1), ("E5", 1), ("D5", 1), ("B4", 1), ("E5", 3)]
    bpm = 160
    lead = seq_track(melody, bpm, "square", 0.2)
    harm = seq_track([(n, d) for n, d in melody], bpm, "saw", 0.06)
    bass = bass_line([("E2", 0.5), ("E2", 0.5), ("E3", 0.5), ("E2", 0.5)] * 8 + [("A2", 0.5)] * 4 + [("B2", 0.5)] * 4, bpm)
    t = np.zeros(max(len(lead), len(bass)))
    t[:len(lead)] += lead + harm; t[:len(bass)] += bass * 0.9
    drums(t, bpm)
    save(os.path.join(MUS, "batalha.wav"), t)

    # --- Batalha boss (mais oscuro) ---
    melody = [("D5", 1), ("F5", 1), ("A5", 1), ("F5", 1), ("D5", 1), ("A4", 1), ("D5", 2),
              ("C5", 1), ("E5", 1), ("G5", 1), ("E5", 1), ("C5", 1), ("G4", 1), ("C5", 2),
              ("B4", 1), ("D5", 1), ("F5", 1), ("A5", 2), ("G5", 1), ("F5", 1), ("E5", 2),
              ("D5", 1), ("C5", 1), ("B4", 1), ("A4", 1), ("D5", 3)]
    bpm = 144
    lead = seq_track(melody, bpm, "square", 0.2)
    bass = bass_line([("D2", 1), ("D2", 0.5), ("D3", 0.5), ("A2", 1), ("A2", 0.5), ("A3", 0.5)] * 4 + [("G2", 1), ("G2", 0.5), ("G3", 0.5), ("A2", 2)] * 2, bpm)
    t = np.zeros(max(len(lead), len(bass)))
    t[:len(lead)] += lead; t[:len(bass)] += bass * 0.9
    drums(t, bpm)
    save(os.path.join(MUS, "boss.wav"), t)

if __name__ == "__main__":
    make_sfx()
    make_music()
    print("AUDIO DONE")