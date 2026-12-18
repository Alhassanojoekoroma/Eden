// One recognition turn at a time. Chrome may process audio via its speech service.
// The conversation coordinator keeps the microphone off while Buddy speaks.
export type Heard =
  | { kind: 'speech'; text: string }
  | { kind: 'idle' | 'cancelled' }
  | { kind: 'error'; code: string };

type SpeechEvent = { resultIndex?: number; results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Rec = {
  start(): void; abort(): void;
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechWindow = Window & { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
function recognizer() {
  if (typeof window === 'undefined') return;
  const w = window as SpeechWindow;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
export const canListen = () => !!recognizer();

export class Listener {
  private stop: ((result: Heard) => void) | undefined;
  lang = 'en-GB';

  listenOnce(timeoutMs = 30000): Promise<Heard> {
    const Recognition = recognizer();
    if (!Recognition) return Promise.resolve({ kind: 'error', code: 'unsupported' });
    if (this.stop) return Promise.resolve({ kind: 'cancelled' });
    return new Promise((resolve) => {
      let rec: Rec;
      try { rec = new Recognition(); } catch { resolve({ kind: 'error', code: 'unavailable' }); return; }
      rec.lang = this.lang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;
      let finished = false;
      let heard: string | undefined;
      let failure: string | undefined;
      const complete = (result: Heard, abort = false) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        this.stop = undefined;
        rec.onresult = rec.onerror = rec.onend = null;
        if (abort) { try { rec.abort(); } catch { /* Already ended. */ } }
        resolve(result);
      };
      const result = (): Heard => heard ? { kind: 'speech', text: heard } : failure ? { kind: 'error', code: failure } : { kind: 'idle' };
      const timer = setTimeout(() => complete(result(), true), timeoutMs);
      this.stop = (value) => complete(value, true);
      rec.onresult = (event) => {
        const text = event.results[event.resultIndex ?? 0]?.[0]?.transcript.trim();
        if (text) heard = text;
      };
      rec.onerror = ({ error }) => {
        if (error !== 'no-speech' && error !== 'aborted') {
          failure = error;
          complete(result(), true);
        }
      };
      rec.onend = () => complete(result());
      try { rec.start(); } catch { complete({ kind: 'error', code: 'unavailable' }, true); }
    });
  }

  cancel() { this.stop?.({ kind: 'cancelled' }); }
  suspend() { this.stop?.({ kind: 'idle' }); }
}

export type ConversationPhase = 'listening' | 'replying';
export class VoiceConversation {
  private run?: AbortController;
  constructor(
    private readonly listener: Pick<Listener, 'listenOnce' | 'cancel'>,
    private readonly delay = () => new Promise<void>((resolve) => setTimeout(resolve, 400)),
  ) {}
  get active() { return !!this.run; }
  stop() {
    const run = this.run;
    this.run = undefined;
    run?.abort();
    this.listener.cancel();
  }
  async start(options: {
    allowed: () => boolean;
    ready?: () => boolean;
    phase: (phase: ConversationPhase | null) => void;
    reply: (text: string, signal: AbortSignal) => Promise<void>;
    error: (code: string) => void;
  }) {
    if (this.active || !options.allowed()) return;
    const run = new AbortController();
    this.run = run;
    const alive = () => this.run === run && options.allowed();
    try {
      while (alive()) {
        if (options.ready && !options.ready()) { await this.delay(); continue; }
        options.phase('listening');
        const heard = await this.listener.listenOnce();
        if (!alive() || heard.kind === 'cancelled') break;
        if (heard.kind === 'idle') { await this.delay(); continue; }
        if (heard.kind === 'error') { options.error(heard.code); break; }
        if (heard.kind === 'speech') {
          options.phase('replying');
          await options.reply(heard.text, run.signal);
          // Allow the playback tail to decay before opening the microphone.
          if (alive()) await this.delay();
        }
      }
    } catch {
      if (alive()) options.error('reply_failed');
    } finally {
      if (this.run === run) {
        this.stop();
        options.phase(null);
      }
    }
  }
}
