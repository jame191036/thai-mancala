/**
 * Game audio controller (GDD §9): Thai pentatonic music, jingles and board/UI SFX.
 *
 * - Every asset ships in both MP3 and OGG so Phaser picks the best codec per browser.
 * - Volume hierarchy: Music 0.4, SFX 0.7, UI 0.5; capture ducks music to 0.2 for 500 ms.
 * - Drop SFX voice cap: at most MAX_DROP_VOICES (6) overlapping drop sounds at once,
 *   and at ×4 speed every other pit drop plays so fast sowing stays crisp.
 * - Recovers suspended WebAudio contexts on tab focus / visibilitychange (iOS & mobile).
 */
import type Phaser from 'phaser';
import { MUSIC, SFX, loadFlag, saveFlag } from '../settings';

export const MUSIC_KEYS = ['bgm_menu', 'bgm_game'] as const;
export type MusicKey = (typeof MUSIC_KEYS)[number];

export const JINGLE_KEYS = ['jingle_round_end', 'jingle_win', 'jingle_lose'] as const;
export type JingleKey = (typeof JINGLE_KEYS)[number];

export const DROP_KEYS = ['sfx_drop_1', 'sfx_drop_2', 'sfx_drop_3', 'sfx_drop_4'] as const;

export const SFX_KEYS = [
  ...DROP_KEYS,
  'sfx_drop_store',
  'sfx_pickup',
  'sfx_capture',
  'sfx_extra_turn',
  'sfx_pass',
  'sfx_dead_pit',
  'sfx_round_end',
] as const;
export type SfxKey = (typeof SFX_KEYS)[number];

export const UI_SFX_KEYS = ['sfx_select', 'sfx_invalid', 'sfx_ui_click', 'sfx_ui_back'] as const;
export type UiSfxKey = (typeof UI_SFX_KEYS)[number];

export const ALL_AUDIO_KEYS = [...MUSIC_KEYS, ...JINGLE_KEYS, ...SFX_KEYS, ...UI_SFX_KEYS] as const;
export type AudioKey = (typeof ALL_AUDIO_KEYS)[number];

export const AUDIO_VOLUMES = {
  music: 0.4,
  duck: 0.2,
  jingle: 0.5,
  sfx: 0.7,
  ui: 0.5,
} as const;

/** Maximum overlapping seed-drop sounds allowed (GDD §9 & Beta AC). */
export const MAX_DROP_VOICES = 6;
const DUCK_MS = 500;

/** Queue every MP3 + OGG pair in PreloaderScene.preload(). */
export function preloadAllAudio(loader: Phaser.Loader.LoaderPlugin): void {
  for (const key of ALL_AUDIO_KEYS) {
    loader.audio(key, [`assets/audio/${key}.mp3`, `assets/audio/${key}.ogg`]);
  }
}

class GameAudio {
  private currentKey: MusicKey | null = null;
  private wantedKey: MusicKey | null = null;
  private currentMusic: Phaser.Sound.BaseSound | null = null;
  private dropVoices: Phaser.Sound.BaseSound[] = [];
  private dropToggle = false;
  private duckTimer: ReturnType<typeof setTimeout> | null = null;
  private unlockBound = false;
  private recoveryInstalled = false;

  /** High-water mark of concurrent drop voices (read by playtests). */
  maxDropVoicesSeen = 0;

  constructor(private readonly game: Phaser.Game) {
    this.installRecovery();
  }

  private get sound(): Phaser.Sound.BaseSoundManager {
    return this.game.sound;
  }

  private musicEnabled(): boolean {
    return loadFlag(this.game.registry, MUSIC);
  }

  private sfxEnabled(): boolean {
    return loadFlag(this.game.registry, SFX);
  }

  private installRecovery(): void {
    if (this.recoveryInstalled) return;
    this.recoveryInstalled = true;
    const resume = () => {
      const mgr = this.sound as Phaser.Sound.WebAudioSoundManager;
      if (mgr?.context?.state === 'suspended') {
        void mgr.context.resume().catch(() => {});
      }
    };
    this.game.events.on('focus', resume);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') resume();
      });
    }
  }

  ensureMusic(key: MusicKey): void {
    this.wantedKey = key;
    if (!this.musicEnabled()) {
      this.stopMusic(false);
      return;
    }
    if (this.currentKey === key && this.currentMusic?.isPlaying) return;

    this.stopMusic(false);
    if (!this.game.cache.audio.exists(key)) return;

    if (this.sound.locked) {
      if (!this.unlockBound) {
        this.unlockBound = true;
        this.sound.once('unlocked', () => {
          this.unlockBound = false;
          if (this.wantedKey) this.ensureMusic(this.wantedKey);
        });
      }
      return;
    }

    const track = this.sound.add(key, { loop: true, volume: AUDIO_VOLUMES.music });
    track.play();
    this.currentKey = key;
    this.currentMusic = track;
  }

  stopMusic(clearWanted = true): void {
    if (clearWanted) this.wantedKey = null;
    if (this.duckTimer !== null) {
      clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    if (this.currentMusic) {
      this.currentMusic.stop();
      this.currentMusic.destroy();
      this.currentMusic = null;
    }
    this.currentKey = null;
  }

  /** Re-apply MUSIC / SFX flags immediately (called from Settings and HUD mute button). */
  syncSettings(): void {
    if (!this.musicEnabled()) {
      this.stopMusic(false);
    } else if (this.wantedKey) {
      this.ensureMusic(this.wantedKey);
    }
  }

  duckMusic(ms = DUCK_MS): void {
    if (!this.currentMusic || !this.currentMusic.isPlaying) return;
    if (this.duckTimer !== null) clearTimeout(this.duckTimer);
    (this.currentMusic as Phaser.Sound.WebAudioSound).setVolume(AUDIO_VOLUMES.duck);
    this.duckTimer = setTimeout(() => {
      this.duckTimer = null;
      if (this.currentMusic && this.currentMusic.isPlaying) {
        (this.currentMusic as Phaser.Sound.WebAudioSound).setVolume(AUDIO_VOLUMES.music);
      }
    }, ms);
  }

  playJingle(key: JingleKey): void {
    if (!this.musicEnabled() || this.sound.locked || !this.game.cache.audio.exists(key)) return;
    this.sound.play(key, { volume: AUDIO_VOLUMES.jingle });
  }

  playSfx(key: SfxKey, rate = 1): void {
    if (!this.sfxEnabled() || this.sound.locked || !this.game.cache.audio.exists(key)) return;
    this.sound.play(key, { volume: AUDIO_VOLUMES.sfx, rate });
  }

  playUi(key: UiSfxKey): void {
    if (!this.sfxEnabled() || this.sound.locked || !this.game.cache.audio.exists(key)) return;
    this.sound.play(key, { volume: AUDIO_VOLUMES.ui });
  }

  /**
   * Play a seed drop with GDD §9 rules:
   * - 4 pit variations with ±5% random pitch; deeper cavity resonance for stores
   * - At ×4 speed (`fastSkip`), play every other pit drop (always play store drops)
   * - Enforce at most MAX_DROP_VOICES (6) overlapping drop voices
   */
  playDrop(isStore: boolean, fastSkip = false): void {
    if (!this.sfxEnabled() || this.sound.locked) return;
    if (fastSkip && !isStore) {
      this.dropToggle = !this.dropToggle;
      if (this.dropToggle) return;
    }

    const key: AudioKey = isStore ? 'sfx_drop_store' : DROP_KEYS[Math.floor(Math.random() * DROP_KEYS.length)];
    if (!this.game.cache.audio.exists(key)) return;

    this.dropVoices = this.dropVoices.filter((v) => v.isPlaying);
    while (this.dropVoices.length >= MAX_DROP_VOICES) {
      const oldest = this.dropVoices.shift();
      oldest?.stop();
      oldest?.destroy();
    }

    const jitter = isStore ? 0.02 : 0.05;
    const rate = 1 + (Math.random() * 2 - 1) * jitter;
    const voice = this.sound.add(key, { volume: AUDIO_VOLUMES.sfx, rate });
    voice.once('complete', () => {
      this.dropVoices = this.dropVoices.filter((v) => v !== voice);
      voice.destroy();
    });
    voice.play();
    this.dropVoices.push(voice);
    if (this.dropVoices.length > this.maxDropVoicesSeen) {
      this.maxDropVoicesSeen = this.dropVoices.length;
    }
  }

  get activeDropVoices(): number {
    this.dropVoices = this.dropVoices.filter((v) => v.isPlaying);
    return this.dropVoices.length;
  }

  get musicKey(): MusicKey | null {
    return this.currentKey;
  }
}

const INSTANCES = new WeakMap<Phaser.Game, GameAudio>();

export function audioOf(scene: Phaser.Scene): GameAudio {
  let inst = INSTANCES.get(scene.game);
  if (!inst) {
    inst = new GameAudio(scene.game);
    INSTANCES.set(scene.game, inst);
  }
  return inst;
}

/** True when either music or SFX is currently enabled. */
export function isAnySoundOn(scene: Phaser.Scene): boolean {
  return loadFlag(scene.registry, MUSIC) || loadFlag(scene.registry, SFX);
}

/** Quick HUD mute toggle: mutes both if either is on; restores both if both are off. */
export function toggleAllSound(scene: Phaser.Scene): boolean {
  const next = !isAnySoundOn(scene);
  saveFlag(scene.registry, MUSIC, next);
  saveFlag(scene.registry, SFX, next);
  audioOf(scene).syncSettings();
  if (next) audioOf(scene).playUi('sfx_ui_click');
  return next;
}
