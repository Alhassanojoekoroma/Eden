import { character } from "./character-controller";
// THE ALGORITHM. Plays a Script (list of Beats) so that Buddy talks, the tutor cursor moves,
// and highlights appear, in the right order and in sync.
//
// For every beat:
//   1. drop actions whose target is not on screen (never crash, just warn)
//   2. set Buddy's mood ('pointing' while the cursor travels, 'speaking' while talking)
//   3. start the cursor glide and apply highlights/arrows immediately
//   4. wait until the cursor has (almost) arrived: min(arrival, LEAD_MS)   <- pointer leads the words
//   5. show the bubble text and speak it (voice on) or time it silently (voice off)
//   6. wait for the speech AND the cursor to finish, then hold briefly
// A new play() or cancel() stops everything from the previous script (no overlapping speech).
import * as registry from './registry';
import type { CursorController } from './cursor';
import type { TutorStore } from './store';
import { queueNextBeat, tutorMustBeSilent, type VoiceGuide } from './voice';
import type { Action, Mood, Script } from './types';

export const LEAD_MS = 450;

export interface DirectorDeps {
  store: TutorStore;
  cursor: CursorController;
  voice: VoiceGuide;
  warn?: (msg: string) => void;
  onPlay?: () => void;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class Director {
  private run = 0;
  private playingRun?: number;
  get playing() { return this.playingRun !== undefined; }
  private bubbleKey = 0;
  private sparkKey = 0;
  constructor(private d: DirectorDeps) {}

  /** Stop speech, cursor and highlights from whatever is playing. */
  cancel(opts: { clearScreen?: boolean } = { clearScreen: true }) {
    this.run++;
    this.playingRun = undefined;
    this.d.voice.cancel();
    if (opts.clearScreen !== false) this.clearScreen();
    this.d.store.set({ mood: 'idle', speaking: false });
  }

  clearScreen() {
    this.d.cursor.hide();
    this.d.store.set({ highlights: [], connectors: [] });
  }

  dismissBubble() { this.d.store.set({ bubble: null }); }

  /** Play a script. Resolves 'done' or 'cancelled'. */
  async play(script: Script, opts: { endMood?: Mood; keepScreen?: boolean; caption?: boolean } = {}): Promise<'done' | 'cancelled'> {
    this.d.voice.cancel();
    const my = ++this.run;
    this.playingRun = my;
    this.d.onPlay?.();
    try { return await this.runScript(script, opts, my); }
    finally { if (this.playingRun === my) this.playingRun = undefined; }
  }

  private async runScript(script: Script, opts: { endMood?: Mood; keepScreen?: boolean; caption?: boolean }, my: number): Promise<'done' | 'cancelled'> {
    const alive = () => my === this.run && !tutorMustBeSilent();
    const { store, voice } = this.d;

    for (const [index, beat] of script.entries()) {
      if (!alive()) return 'cancelled';
      // The screen may still be rendering (route change, setState just called): give targets a moment to appear.
      await this.waitForTargets(beat.actions ?? []);
      if (!alive()) return 'cancelled';
      const actions = this.validActions(beat.actions ?? []);
      const moving = actions.some((a) => a.a === 'point' || a.a === 'click');

      const focus = actions.find(a => a.a === "point" || a.a === "click");
      const target = focus?.target ?? actions.find(a => a.a === "highlight")?.targets[0];
      if (target && typeof window !== "undefined") character.guideTo(target);
      // mood
      const speakingMood: Mood = beat.mood ?? (beat.say ? 'speaking' : store.get().mood);
      store.set({ mood: moving ? 'pointing' : speakingMood });

      // apply actions
      let arrival: Promise<boolean> = Promise.resolve(true);
      for (const a of actions) arrival = this.apply(a, arrival);

      // pointer leads the words
      if (moving) await Promise.race([arrival, sleep(LEAD_MS)]);
      if (!alive()) return 'cancelled';

      // speak
      if (beat.say) {
        store.set({ bubble: opts.caption === false ? null : { text: beat.say, key: ++this.bubbleKey }, mood: speakingMood === 'pointing' ? 'speaking' : speakingMood });
        queueNextBeat(voice, script.slice(index + 1).find(next => next.say)?.say);
        const spoken = voice.speak(beat.say);
        await Promise.all([spoken, arrival]);
      } else {
        await arrival;
      }
      if (!alive()) return 'cancelled';
      if (beat.mood && !beat.say) await sleep(beat.holdMs ?? 600);
      await sleep(beat.holdMs ?? 350);
    }
    if (!alive()) return 'cancelled';
    store.set({ mood: opts.endMood ?? 'idle', speaking: false });
    if (opts.keepScreen === false) this.clearScreen();
    return 'done';
  }

  /** Wait (max timeoutMs) until every target of these actions exists in the DOM. Never throws. */
  private async waitForTargets(actions: Action[], timeoutMs = 900): Promise<void> {
    const need = actions.flatMap((a) => (a.a === 'point' || a.a === 'click' || a.a === 'sparkle' ? [a.target] : a.a === 'highlight' ? a.targets : a.a === 'connect' ? [a.from, a.to] : []));
    if (!need.length) return;
    const t0 = Date.now();
    while (need.some((id) => !registry.has(id)) && Date.now() - t0 < timeoutMs) {
      await new Promise<void>((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 16)));
    }
  }

  private validActions(actions: Action[]): Action[] {
    const warn = this.d.warn ?? (() => {});
    return actions.filter((a) => {
      const need: string[] =
        a.a === 'point' || a.a === 'click' || a.a === 'sparkle' ? [a.target]
        : a.a === 'highlight' ? a.targets
        : a.a === 'connect' ? [a.from, a.to]
        : [];
      const missing = need.filter((id) => !registry.has(id));
      if (missing.length) { warn(`tutor: target(s) not on screen, action skipped: ${missing.join(', ')}`); return false; }
      return true;
    });
  }

  /** Apply one action. Returns a promise that resolves when the cursor has arrived (chained). */
  private apply(a: Action, prev: Promise<boolean>): Promise<boolean> {
    const { store, cursor } = this.d;
    switch (a.a) {
      case 'point': return prev.then(() => cursor.moveTo(a.target, a.anchor));
      case 'click': return prev.then(async () => { const ok = await cursor.moveTo(a.target); if (ok) cursor.click(); return ok; });
      case 'highlight': {
        const style = a.style ?? 'ring';
        const keep = store.get().highlights.filter((h) => !a.targets.includes(h.id));
        store.set({ highlights: [...keep, ...a.targets.map((id) => ({ id, style }))] });
        return prev;
      }
      case 'connect': {
        store.set({ connectors: [...store.get().connectors.filter((c) => !(c.from === a.from && c.to === a.to)), { from: a.from, to: a.to }] });
        return prev;
      }
      case 'sparkle': {
        const p = registry.point(a.target, { x: 0.5, y: 0.5 });
        if (!p || cursor.reducedMotion()) return prev;                 // reduced motion: the green ring is enough
        const key = ++this.sparkKey;
        store.set({ sparkles: [...(store.get().sparkles ?? []), { key, x: p.x, y: p.y }] });
        setTimeout(() => store.set({ sparkles: (store.get().sparkles ?? []).filter((x) => x.key !== key) }), 1300);
        return prev;
      }
      case 'clear': this.clearScreen(); return prev;
    }
  }
}
