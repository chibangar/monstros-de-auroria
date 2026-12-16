// =====================================================================
//  Monstros de Auroria — gestao de audio (musicas em loop + SFX)
//  O Boot liga o manager de som via AUR.Audio.registrar(scene.sound).
//  Volumes controlados pelas opcoes guardadas no estado.
// =====================================================================
"use strict";

(function () {
  AUR.Audio = {
    _som: null,          // SoundManager (ligado no Boot)
    _musicaAtual: null,  // chave da musica a tocar
    _instMusica: null,   // instancia do som da musica

    registrar: function (som) {
      this._som = som;
      // Aplica volumes guardados (se houver musica ja criada)
      if (this._instMusica) this._instMusica.setVolume(this.volMusica());
    },

    volMusica: function () {
      return (AUR.Estado && AUR.Estado.opcoes) ? AUR.Estado.opcoes.volMusica : 0.7;
    },
    volSfx: function () {
      return (AUR.Estado && AUR.Estado.opcoes) ? AUR.Estado.opcoes.volSfx : 0.8;
    },

    // Toca (ou mantem) uma musica em loop. Se ja estiver a tocar a mesma,
    // nao reinicia; se foi parada (ex.: autoplay bloqueado), volta a tocar.
    tocarMusica: function (chave) {
      if (!this._som || !chave) return;
      if (this._musicaAtual === chave && this._instMusica && this._instMusica.isPlaying) return;
      this.pararMusica();
      this._musicaAtual = chave;
      const s = this._som.add(chave, { loop: true });
      s.setVolume(this.volMusica());
      s.play();
      this._instMusica = s;
    },

    pararMusica: function () {
      if (this._instMusica) {
        try { this._instMusica.stop(); this._instMusica.destroy(); } catch (e) {}
        this._instMusica = null;
      }
      this._musicaAtual = null;
    },

    // Toca um efeito sonoro pontual
    sfx: function (chave) {
      if (!this._som || !chave) return;
      const s = this._som.play(chave);
      if (s && s.setVolume) s.setVolume(this.volSfx());
    },

    setVolMusica: function (v) {
      AUR.Estado.opcoes.volMusica = v;
      if (this._instMusica) this._instMusica.setVolume(v);
    },
    setVolSfx: function (v) {
      AUR.Estado.opcoes.volSfx = v;
    }
  };
})();