import type { TutorStore } from './store';

export type VoiceChoice = 'female' | 'male' | 'voice1' | 'voice2';
const KEY = 'eden.voiceGuide.v1';
// Allow time for the 12-second provider request, authentication and the download.
const TTS_TIMEOUT_MS = 15_000;

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export interface VoiceOptions {
  /** Pretend duration per word when voice is off or unavailable. */
  silentMsPerWord?: number;
  /** If speech does not start within this time, treat audio as blocked. */
  blockedAfterMs?: number;
  /** Voice starts ON for a new student (they can turn it off; the choice is then remembered). Default true. */
  defaultEnabled?: boolean;
}


// The Director supplies the next caption without changing VoiceGuide's public API.
const upcoming = new WeakMap<VoiceGuide, string>();
export function queueNextBeat(voice: VoiceGuide, text: string | undefined) {
  if (text) upcoming.set(voice, text);
  else upcoming.delete(voice);
}

export function tutorMustBeSilent() {
  if (typeof window === 'undefined') return false;
  return /^\/mocks(?:\/|$)/.test(window.location.pathname) ||
    document.querySelector('[data-tutor-silent="true"],[data-eden-muted="true"]') !== null;
}

const clips = new Map<string, string>();
const loading = new Map<string, Promise<string>>();
let manifest: Promise<Record<string, string>> | undefined;
function neutralLine(text: string) {
  return text.replace(/^Hi(?:,? [^!]+)! (?=I'm EDEN|How are you\?)/i, 'Hi! ');
}
async function clipFor(raw: string, choice: VoiceChoice) {
  const text = neutralLine(raw);
  const voice = choice === 'voice2' || choice === 'male' ? 'male' : 'female';
  const key = JSON.stringify([voice, text]);
  const cached = clips.get(key);
  if (cached) return cached;
  const pending = loading.get(key);
  if (pending) return pending;

  const load = async () => {
    manifest ??= fetch('/tts/tts-manifest.json', { signal: AbortSignal.timeout(1200), credentials: 'same-origin' })
      .then(r => r.ok ? r.json() : {}).catch(() => { manifest = undefined; return {}; });
    const file = (await manifest!)[key];
    if (typeof file === 'string' && /^[a-f0-9]{64}\.mp3$/.test(file)) return '/tts/' + file;
    const response = await fetch('/api/tts', {
      method: 'POST', credentials: 'same-origin', signal: AbortSignal.timeout(TTS_TIMEOUT_MS), headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice }),
    });
    if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) throw Error('tts_unavailable');
    const blob = await response.blob();
    if (!blob.size) throw Error('tts_unavailable');
    const url = URL.createObjectURL(blob);
    if (clips.size >= 64) {
      const oldest = clips.entries().next().value;
      if (oldest) { URL.revokeObjectURL(oldest[1]); clips.delete(oldest[0]); }
    }
    clips.set(key, url);
    return url;
  };
  const job = load();
  loading.set(key, job);
  try { return await job; } finally { loading.delete(key); }
}

export class VoiceGuide {
  private store: TutorStore;
  private opts: Required<VoiceOptions>;
  private runId = 0;
  private audio: HTMLAudioElement | null = null;
  private blockedText = '';
  private playCurrent: (() => void) | null = null;
  private context: AudioContext | null = null;
  private cancelCurrent: (() => void) | null = null;
  onLevel?: (level: number) => void;        // 0..100 mouth opening
  private mouthTimer: ReturnType<typeof setInterval> | null = null;

  constructor(store: TutorStore, opts: VoiceOptions = {}) {
    this.store = store;
    this.opts = { silentMsPerWord: 300, blockedAfterMs: 1500, defaultEnabled: true, ...opts };
    this.loadPrefs();
  }

  // ---------- preferences ----------
  private loadPrefs() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
      if (!raw) { this.store.set({ voiceEnabled: this.opts.defaultEnabled }); return; }
      const p = JSON.parse(raw);
      this.store.set({
        voiceEnabled: !!p.enabled,
        voiceChoice: ['male', 'voice2'].includes(p.voice) ? 'male' : 'female',
        volume: typeof p.volume === 'number' ? Math.min(1, Math.max(0, p.volume)) : 1,
      });
    } catch { /* ignore */ }
  }
  private savePrefs() {
    try {
      const s = this.store.get();
      localStorage.setItem(KEY, JSON.stringify({ enabled: s.voiceEnabled, voice: s.voiceChoice, volume: s.volume }));
    } catch { /* ignore */ }
  }
  setEnabled(on: boolean) {
    this.store.set({ voiceEnabled: on, voiceBlocked: false });
    if (!on) this.cancel();
    this.savePrefs();
  }
  setChoice(v: VoiceChoice) { this.store.set({ voiceChoice: v }); this.savePrefs(); }
  setVolume(v: number) {
    const volume = Math.min(1, Math.max(0, v));
    this.store.set({ volume });
    if (this.audio) this.audio.volume = volume;
    this.savePrefs();
  }

  availableChoices(): { id: VoiceChoice; label: string }[] {
    return [{ id: 'female', label: 'Female voice' }, { id: 'male', label: 'Male voice' }];
  }
  speak(raw: string): Promise<'done' | 'cancelled'> {
    const wasBlocked = this.store.get().voiceBlocked;
    const next = upcoming.get(this);
    upcoming.delete(this);
    this.cancel();
    if (wasBlocked) this.store.set({ voiceBlocked: true });
    if (tutorMustBeSilent()) return Promise.resolve('cancelled');
    const run = this.runId;
    const state = this.store.get();
    const text = neutralLine(raw);
    const duration = Math.max(900, text.trim().split(/\s+/).length * this.opts.silentMsPerWord);
    return new Promise(resolve => {
      let done = false;
      const navigation = (typeof window === 'undefined' ? undefined : (window as Window & { navigation?: EventTarget }).navigation);
      const onNavigate = () => this.cancel();
      navigation?.addEventListener('navigate', onNavigate);
      let timer: ReturnType<typeof setTimeout> | undefined;
      let source: MediaElementAudioSourceNode | undefined;
      let analyser: AnalyserNode | undefined;
      const clearAudio = () => {
        const audio = this.audio;
        if (audio) {
          audio.onended = audio.onerror = audio.onplaying = audio.onpause = null;
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        }
        source?.disconnect();
        analyser?.disconnect();
        this.audio = null;
      };
      const finish = (result: 'done' | 'cancelled') => {
        if (done) return;
        done = true;
        navigation?.removeEventListener('navigate', onNavigate);
        clearTimeout(timer);
        clearAudio();
        this.cancelCurrent = this.playCurrent = null;
        this.stopMouth();
        this.store.set({ speaking: false });
        resolve(result);
      };
      this.cancelCurrent = () => finish('cancelled');
      this.store.set({ speaking: true });
      const silent = () => {
        clearTimeout(timer);
        this.startMouth();
        timer = setTimeout(() => finish('done'), duration);
      };
      if (!state.voiceEnabled || typeof window === 'undefined' || state.paused) { silent(); return; }
      let prefetched = false;
      const prefetch = () => {
        if (next && !prefetched && !tutorMustBeSilent() && this.store.get().voiceEnabled) {
          prefetched = true;
          void clipFor(next, this.store.get().voiceChoice).catch(() => {});
        }
      };
      const blocked = () => {
        if (done) return;
        this.stopMouth();
        this.blockedText = text;
        this.store.set({ voiceBlocked: true });
        clearTimeout(timer);
        timer = setTimeout(() => finish('done'), duration);
      };
      const showCaption = () => {
        if (done) return;
        if (tutorMustBeSilent()) { finish('cancelled'); return; }
        clearAudio();
        this.store.set({ voiceEngine: "silent" });
        silent();
      };

      void clipFor(text, state.voiceChoice).then(url => {
        if (done || run !== this.runId) return;
        if (tutorMustBeSilent()) { finish('cancelled'); return; }
        const audio = this.audio = new Audio(url);
        audio.volume = this.store.get().volume;
        const play = () => {
          if (done || this.store.get().paused) return;
          clearTimeout(timer);
          void audio.play().catch((error: Error) => {
            if (done || this.audio !== audio || this.store.get().paused) return;
            if (error.name === 'NotAllowedError') blocked();
            else showCaption();
          });
        };
        this.playCurrent = play;
        audio.onplaying = () => {
          clearTimeout(timer);
          this.store.set({ voiceBlocked: false, voiceEngine: "elevenlabs" });
          this.startMouth(); prefetch();
          try {
            this.context ??= new AudioContext();
            const context = this.context;
            void context.resume().then(() => {
              if (done || this.audio !== audio || audio.paused || context.state !== 'running') return;
              if (!source) {
                const meter = context.createAnalyser();
                meter.fftSize = 256;
                const input = context.createMediaElementSource(audio);
                input.connect(context.destination);
                input.connect(meter);
                source = input;
                analyser = meter;
              }
              const meter = analyser!;
              const data = new Uint8Array(meter.fftSize);
              this.startMouth(() => {
                meter.getByteTimeDomainData(data);
                let peak = 0;
                for (const sample of data) peak = Math.max(peak, Math.abs(sample - 128));
                return Math.min(100, peak * 2);
              });
            }).catch(() => {});
          } catch { /* Simulated levels remain active while audio plays. */ }
        };
        audio.onpause = () => this.stopMouth();
        audio.onended = () => finish('done');
        audio.onerror = showCaption;
        play();
      }).catch(showCaption);
    });
  }

  resumeBlocked() {
    if (!this.store.get().voiceBlocked) return;
    this.store.set({ voiceBlocked: false });
    if (this.playCurrent) this.playCurrent();
    else if (this.blockedText) void this.speak(this.blockedText);
  }
  pause() {
    this.store.set({ paused: true });
    this.audio?.pause();
    this.stopMouth();
  }
  resume() {
    this.store.set({ paused: false });
    this.playCurrent?.();
  }
  cancel() {
    this.blockedText = '';
    this.runId++;
    this.cancelCurrent?.();
    this.stopMouth();
    this.store.set({ speaking: false, voiceBlocked: false });
  }
  private startMouth(level = () => 25 + Math.random() * 55) {
    this.stopMouth();
    this.mouthTimer = setInterval(() => this.onLevel?.(level()), 90);
  }
  private stopMouth() {
    if (this.mouthTimer) clearInterval(this.mouthTimer);
    this.mouthTimer = null;
    this.onLevel?.(0);
  }
}
