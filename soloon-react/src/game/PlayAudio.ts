export class PlayAudio {
  private static instance: PlayAudio;
  private musicAudio: HTMLAudioElement | null = null;
  private windAudio: HTMLAudioElement | null = null;

  public musicVolume: number = 0.5;
  public sfxVolume: number = 1.0;

  private constructor() {
    // Load from local storage
    const storedMusic = localStorage.getItem("musicVolume");
    const storedSfx = localStorage.getItem("sfxVolume");

    if (storedMusic !== null) this.musicVolume = parseFloat(storedMusic);
    if (storedSfx !== null) this.sfxVolume = parseFloat(storedSfx);
  }

  static getInstance(): PlayAudio {
    if (!PlayAudio.instance) {
      PlayAudio.instance = new PlayAudio();
    }
    return PlayAudio.instance;
  }

  setMusicVolume(vol: number) {
    this.musicVolume = vol;
    localStorage.setItem("musicVolume", vol.toString());
    if (this.musicAudio) {
      this.musicAudio.volume = vol;
    }
    if (this.windAudio) {
      this.windAudio.volume = vol;
    }
  }

  setSfxVolume(vol: number) {
    this.sfxVolume = vol;
    localStorage.setItem("sfxVolume", vol.toString());
  }

  // --- Music & Ambience ---

  wind() {
    if (this.windAudio) return;
    this.windAudio = new Audio("/sfx/wind.mp3");
    this.windAudio.loop = true;
    this.windAudio.volume = this.musicVolume;
    this.windAudio.play().catch((e) => console.warn("Wind play failed:", e));
  }

  stopWind() {
    if (this.windAudio) {
      this.windAudio.pause();
      this.windAudio.currentTime = 0;
      this.windAudio = null;
    }
  }

  music() {
    if (this.musicAudio) return;

    this.stopWind();

    this.musicAudio = new Audio("/sfx/music_saloon.mp3");
    this.musicAudio.loop = true;
    this.musicAudio.volume = 0;
    this.musicAudio.play().catch((e) => console.warn("Music play failed:", e));

    // Fade in
    const fadeDuration = 2000;
    const fadeSteps = 20;
    const stepTime = fadeDuration / fadeSteps;
    const targetVolume = this.musicVolume;
    let currentStep = 0;

    const fadeInterval = setInterval(() => {
      if (!this.musicAudio) {
        clearInterval(fadeInterval);
        return;
      }
      currentStep++;
      // Re-check targetVolume in case it changed during fade
      const currentTarget = this.musicVolume;
      this.musicAudio.volume = (currentStep / fadeSteps) * currentTarget;
      if (currentStep >= fadeSteps) {
        clearInterval(fadeInterval);
      }
    }, stepTime);
  }

  stopMusic() {
    if (this.musicAudio) {
      this.musicAudio.pause();
      this.musicAudio.currentTime = 0;
      this.musicAudio = null;
    }
  }

  // --- SFX ---

  private playSfx(filename: string, delayMs: number = 0, volume: number = 1.0) {
    setTimeout(() => {
      const audio = new Audio(`/sfx/${filename}`);
      audio.volume = volume * this.sfxVolume;
      audio
        .play()
        .catch((e) => console.warn(`SFX ${filename} play failed:`, e));
    }, delayMs);
  }

  ui(delayMs: number = 0) {
    this.playSfx("ui.mp3", delayMs, 0.6);
  }

  victory(delayMs: number = 0) {
    this.playSfx("victory.mp3", delayMs, 1.0);
  }

  empty(delayMs: number = 0) {
    this.playSfx("empty.mp3", delayMs, 0.8);
  }

  shoot(delayMs: number = 0) {
    this.playSfx("shoot.mp3", delayMs, 0.8);
  }

  hurt(delayMs: number = 0) {
    const variant = Math.random() < 0.5 ? "hurt1.mp3" : "hurt2.mp3";
    this.playSfx(variant, delayMs, 0.9);
  }

  death(delayMs: number = 0) {
    this.playSfx("death.mp3", delayMs, 1.0);
  }

  fall(delayMs: number = 0) {
    this.playSfx("fall.mp3", delayMs, 0.6);
  }

  reload(delayMs: number = 0) {
    this.playSfx("reload.mp3", delayMs, 0.8);
  }
}
