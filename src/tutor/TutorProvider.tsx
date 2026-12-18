'use client';
// TutorProvider = the engine (store + voice + cursor + director + coach). TutorStage = the on-screen UI.
// Put <TutorProvider><YourApp/><TutorStage/></TutorProvider> once, in the root layout (a client component).
import React, { createContext, useContext, useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { isNavigationRequest, studentTool } from "./student-tools";
import { character } from "./character-controller";
import { useGuidanceDock } from "./GuidanceDock";
import { EdenCharacter } from "./EdenCharacter";
import { readScreen, rememberTurn, isPlanRequest } from "./context";
import { Buddy, buddyBridge } from './Buddy';
import { Overlay, TUTOR_CSS } from './Overlay';
import { Coach } from './coach';
import { CursorController } from './cursor';
import { Director } from './director';
import { onboardingScript, type OnboardingStep } from './onboarding';
import * as registry from './registry';
import { createStore, type TutorStore } from './store';
import { TUTOR_NAME, type Mood, type ResultInfo, type Script, type TutorQuestion, type TutorState } from './types';
import { VoiceGuide, type VoiceChoice } from './voice';
import { greeting, intentFromSuggestion, matchIntent, respond, type GuideAction, type GuideContext, type GuideReply } from './guide';
import { Listener, VoiceConversation, canListen } from './listen';
import { usePathname } from 'next/navigation';
import { EdenDress } from './Dress';
import { emptyRewards, equip as equipItem, recordEvent, unequip as unequipSlot, type Item, type RewardEvent, type RewardState, type Slot } from './rewards';

type RequestOptions = { source?: 'text' | 'voice'; signal?: AbortSignal };
type LearningHandler = (text: string, ctx: GuideContext, options: RequestOptions) => void | Promise<void>;
type GuideHandlers = { onAction?: (a: GuideAction) => void; onUnknown?: (text: string, ctx: GuideContext, options: RequestOptions) => void | Promise<void> };
const blockedConversation = () => document.hidden || /^\/mocks(?:\/|$)/.test(window.location.pathname) || !!document.querySelector('[data-tutor-silent="true"],[data-eden-muted="true"]');
function speechError(code: string) {
  if (code === 'not-allowed' || code === 'service-not-allowed') return 'Microphone access is blocked. Allow it in your browser, or type your question.';
  if (code === 'audio-capture') return 'No microphone was found. Connect one or type your question.';
  if (code === 'network') return 'Speech recognition lost its connection. Try Talk again or type your question.';
  if (code === 'reply_failed') return 'Buddy couldn’t finish that reply. Try again or type your question.';
  return 'Voice input is unavailable. You can still type your question.';
}

const INITIAL: TutorState = {
  mood: 'idle', speaking: false, bubble: null, highlights: [], connectors: [],
  voiceEnabled: false, voiceBlocked: false, voiceChoice: 'female', volume: 1, paused: false, coaching: false,
  suggestions: [], listening: false, sparkles: [], rewards: emptyRewards(),
};

export interface TutorApi {
  /** Play any script (onboarding, dashboard messages, custom guidance). */
  play(script: Script, opts?: { endMood?: Mood; keepScreen?: boolean; caption?: boolean }): Promise<'done' | 'cancelled'>;
  /** Onboarding: play the scripted lines for a step. Works with voice off (text bubble only). */
  onboarding(step: OnboardingStep, ctx?: { nickname?: string; exam?: string; subjects?: string[] }): Promise<'done' | 'cancelled'>;
  /** Call when a question is shown. Reads it aloud, rings elements. */
  startQuestion(q: TutorQuestion, options?: { compact?: boolean }): Promise<void>;
  /** Call right after grading an answer. Handles praise, encouragement and automatic coaching. */
  submitResult(q: TutorQuestion, r: ResultInfo, options?: { compact?: boolean }): Promise<'correct' | 'wrong' | 'coach' | 'none'>;
  /** "Not now": stop auto-coaching for the current question. */
  dismissCoach(): void;
  /** Stop everything and clear the screen (call when leaving a lesson). */
  stop(): void;
  setMood(m: Mood): void;
  /** Eden as an assistant for the whole app: greeting, typed/spoken requests, tap-to-talk. */
  guide: {
    /** Give Eden the real data: nickname + subjects (+ unfinished lesson). Call whenever it changes. */
    setContext(c: GuideContext): void;
    /** The app does the navigation. Eden only asks. Called AFTER Eden has said his line. */
    setHandlers(h: GuideHandlers, scope?: 'app'): void;
    /** The active exercise or Study Board takes priority over app navigation. */
    setLearningHandler(handler: LearningHandler): () => void;
    discuss(text: string, context?: { lessonId?: string; askId?: string; boardResponse?: {attempts:number;lastAnswer:string}; topic?: string; attemptId?: string; stepIndex?: number }, signal?: AbortSignal): Promise<void>;
    greet(): Promise<void>;                         // "Hi Mariama! How are you? ..." + tappable choices
    ask(text: string, options?: RequestOptions): Promise<GuideReply['action'] | undefined>;   // typed or spoken request
    choose(suggestionId: string): Promise<void>;    // a tapped choice
    listen(): Promise<void>;                        // toggles a foreground conversation
    endConversation(): void;
    canListen(): boolean;
  };
  /** Rewards: unlockable looks for Eden. Counted automatically on correct answers; call record() for lessons/levels. */
  rewards: {
    get(): RewardState;
    load(saved: Partial<RewardState>): void;                 // restore from your database at login
    record(ev: RewardEvent): Item[];                        // returns items unlocked by this event (Eden celebrates)
    equip(itemId: string): void; unequip(slot: Slot): void;
    setHandlers(h: { onChange?: (s: RewardState) => void }): void;   // save to your database here
  };
  voice: {
    setEnabled(on: boolean): void; setChoice(v: VoiceChoice): void; setVolume(v: number): void;
    pause(): void; resume(): void; resumeBlocked(): void;
    choices(): { id: VoiceChoice; label: string }[];
  };
}

interface Engine { syncOwner:()=>void;store: TutorStore; voice: VoiceGuide; cursor: CursorController; director: Director; coach: Coach; api: TutorApi }
const Ctx = createContext<Engine | null>(null);

function useEngine(): Engine {
  const e = useContext(Ctx);
  if (!e) throw new Error('Tutor hooks must be used inside <TutorProvider>');
  return e;
}
/** The tutor commands. Does not re-render on every state change. */
export function useTutor(): TutorApi { return useEngine().api; }
/** The live tutor state (mood, bubble, voice settings...). Re-renders when it changes. */
export function useTutorState(): TutorState {
  const { store } = useEngine();
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

const nextFrames = (n = 2) => new Promise<void>((res) => { const go = (i: number) => (i <= 0 ? res() : requestAnimationFrame(() => go(i - 1))); go(n); });

/** Private fields: Buddy never talks over someone typing these. */
function isPrivateField(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.hasAttribute('data-tutor-private')) return true;
  if (el instanceof HTMLInputElement) {
    if (['password', 'email', 'tel'].includes(el.type)) return true;
    if (/(name|email|tel|username|password|address|bday)/.test((el.autocomplete || '').toLowerCase())) return true;
  }
  return false;
}

function createEngine(debug: boolean, voiceDefaultOn: boolean): Engine {
    const store = createStore(INITIAL);
    const voice = new VoiceGuide(store, { defaultEnabled: voiceDefaultOn });
    const cursor = new CursorController();
    const listener = new Listener();
    const director = new Director({ store, cursor, voice, onPlay: () => listener.suspend(), warn: (m) => { if (debug) console.warn(m); } });
    const coach = new Coach();
    let current: TutorQuestion | null = null;
    let gctx: GuideContext = { subjects: [] };
    let handlers: GuideHandlers = {};
    let appHandlers: GuideHandlers = {};
    let learning: { handler: LearningHandler; path: string } | undefined;
    const conversation = new VoiceConversation(listener);
    let coachRequest: AbortController | undefined;
    let conversationOwner: string | undefined;
    let planHref: string | undefined;
    let priorTopic: string | undefined;
    let turns: { question: string; reply: string }[] = [];
    const endConversation = () => {
      coachRequest?.abort();
      if (!conversation.active) return;
      conversation.stop();
      director.cancel({ clearScreen: false });
      store.set({ listening: false, conversation: undefined });
    };
    voice.onLevel = (n) => buddyBridge.setLevel(n);
    // while the tutor is guiding, the eyes follow the TUTOR cursor; otherwise they follow the student's own pointer
    cursor.onMove = (x, y) => { if (cursor.shown) buddyBridge.lookAt(x, y); };
    cursor.home = () => registry.point('buddy', { x: 0.7, y: 0.5 }) ?? { x: 60, y: window.innerHeight - 60 };

    // ---- rewards ----
    const rewardBase = 'eden.rewards.v1';
    let rewardKey='';
    let rewardHandlers: { onChange?: (s: RewardState) => void } = {};
    const rewarded = new Set<string>();                    // a question counts once per session (no farming by repeating it)
    const syncOwner=()=>{
      if(typeof document==="undefined")return;
      const id=document.querySelector<HTMLElement>("[data-eden-owner]")?.dataset.edenOwner;
      const key=id?rewardBase+"."+id:rewardBase;
      if(key===rewardKey)return;
      rewardKey=key;rewarded.clear();correctRun=0;
      let saved={};
      try{saved=JSON.parse(localStorage.getItem(key)??"{}");}catch{}
      store.set({rewards:{...emptyRewards(),...saved}});
    };
    const setRewards = (r: RewardState) => { store.set({ rewards: r }); try { localStorage.setItem(rewardKey, JSON.stringify(r)); } catch { /* ignore */ } rewardHandlers.onChange?.(r); };
    let correctRun=0;
    const record = (ev: RewardEvent): Item[] => {
      if(ev.type==="correct") { if(document.body.dataset.edenResetStreak) {correctRun=0;delete document.body.dataset.edenResetStreak;} character.celebrate(++correctRun); }
      if(ev.type==="lesson-complete") character.celebrate(6);
      const out = recordEvent(store.get().rewards ?? emptyRewards(), ev); setRewards(out.state); return out.unlocked; };
    const celebrate = (items: Item[]): Script => items.length ? [{ say: `You unlocked ${items.map((i) => i.name).join(' and ')}! Want to wear ${items.length > 1 ? 'them' : 'it'}?`, mood: 'celebrating', actions: [{ a: 'sparkle', target: 'buddy' }] }] : [];

    /** Chips shown after a wrong answer: only for the help this question actually has. */
    const helpChips = (q: TutorQuestion) => [
      ...(q.teach?.length ? [{ id: 'teach', label: "I don't get it" }] : []),
      ...(q.method?.length ? [{ id: 'method:0', label: 'Show me the method' }] : []),
    ];
    const playHelp = async (script: Script, chips: { id: string; label: string }[]) => {
      store.set({ suggestions: [], coaching: false });
      const r = script.length ? await director.play(script, { endMood: 'idle', keepScreen: true }) : 'done';
      if (r === 'done') store.set({ suggestions: chips });      // a cancelled script (student moved on) must not put old choices back
    };

    /** Play a guide reply; set the choice chips; call the app action only after Eden finished speaking. */
    const runReply = async (reply: GuideReply): Promise<boolean> => {
      if (reply.stop) { director.cancel(); store.set({ coaching: false, bubble: null, suggestions: [] }); return false; }
      store.set({ suggestions: reply.suggestions });
      const r = reply.script.length ? await director.play(reply.script, { endMood: 'idle', keepScreen: true }) : 'done';
      if (r === 'done' && reply.action) {
        store.set({ suggestions: [] });
        const handleAction = reply.action.type === 'class' ? (appHandlers.onAction ?? handlers.onAction) : handlers.onAction;
        handleAction?.(reply.action);
      }
      return r === 'done';
    };

    const api: TutorApi = {
      play: (script, opts) => director.play(script, opts),
      onboarding: (step, ctx) => director.play(onboardingScript(step, ctx)),
      async startQuestion(q, { compact = false } = {}) {
        current = q;
        director.cancel(); store.set({ coaching: false, suggestions: [] });
        await nextFrames(2);                                   // wait until the question's elements exist
        const script = coach.startQuestion(q);
        if (script.length) await director.play(script, { caption: !compact });
      },
      async submitResult(q, r, { compact = false } = {}) {
        current = q;
        director.cancel();
        if(!r.correct && q.mode!=="exam") { correctRun=0; character.oops(); }
        const out = coach.onResult(q, r);
        let unlocked: Item[] = [];
        if (r.correct && q.mode !== 'exam' && !rewarded.has(q.id)) { rewarded.add(q.id); unlocked = record({ type: 'correct' }); }
        if(out.kind==="correct" && correctRun>=3 && out.script[0]) out.script[0].say=correctRun>=5?"Five in a row!":"On fire!";
        const script = out.kind === 'correct' ? [...out.script, ...celebrate(unlocked)] : out.script;
        const chips = out.kind === 'correct'
          ? unlocked.slice(0, 2).map((i) => ({ id: `equip:${i.id}`, label: `Wear ${i.name}` }))
          : out.kind === 'none' ? [] : helpChips(q);
        store.set({ coaching: out.kind === 'coach' && !compact, suggestions: compact ? [] : chips });
        if (script.length) await director.play(script, { endMood: out.kind === 'correct' ? 'happy' : 'idle', keepScreen: out.kind === 'coach', caption: !compact });
        return out.kind;
      },
      dismissCoach() { if (current) coach.dismiss(current); store.set({ coaching: false }); director.cancel(); },
      stop() { if (typeof window !== "undefined") window.dispatchEvent(new Event("eden:clear-cue")); coachRequest?.abort(); endConversation(); director.cancel(); store.set({ coaching: false, bubble: null, suggestions: [], listening: false, sparkles: [] }); },
      setMood: (m) => store.set({ mood: m }),
      guide: {
        setContext: (c) => { gctx = c; },
        setHandlers: (h, scope) => { if (scope === 'app') appHandlers = h; else handlers = h; },
        setLearningHandler(handler) {
          const entry = { handler, path: window.location.pathname };
          learning = entry;
          return () => { if (learning === entry) learning = undefined; };
        },
        canListen: () => canListen(),
        async discuss(text, context = {}, signal) {
          if (blockedConversation() || signal?.aborted) return;
          const page = window.location.href;
          const state = readScreen();
          const owner = document.querySelector<HTMLElement>("[data-eden-owner]")?.dataset.edenOwner;
          if (conversationOwner !== owner) { priorTopic = undefined; planHref = undefined; conversationOwner = owner; }
          turns = [];
          for (let i = 1; i < state.recentMessages.length; i++) {
            const a = state.recentMessages[i-1], b = state.recentMessages[i];
            if (a.role === "user" && b.role === "assistant") turns.push({question:a.text,reply:b.text});
          }
          coachRequest?.abort();
          const request = new AbortController(); coachRequest = request;
          const abort = () => request.abort();
          signal?.addEventListener("abort", abort, { once: true });
          director.cancel(); store.set({ mood: "thinking", suggestions: [] });
          try {
            const question = text.trim().slice(0, 450);
            const response = await fetch("/api/tutor/conversation", {
              method: "POST", headers: { "Content-Type": "application/json" }, signal: request.signal,
              body: JSON.stringify({ question, ...context, view: state, previousTopic: priorTopic, history: turns }),
            });
            const data = await response.json();
            if (request.signal.aborted || window.location.href !== page || blockedConversation()) return;
            if (!response.ok) {
              if (response.status !== 403) await runReply({ script: [{ say: response.status === 429 ? "Give me a moment before your next question." : "I couldn’t reach the study assistant. Try again in a moment." }], suggestions: [] });
              return;
            }
            if (typeof data.reply !== "string") return;
            rememberTurn(owner,question,data.reply);
            const operation=studentTool.safeParse(data.tool);
            planHref=operation.success && operation.data.name==="show_today_plan"?data.href:undefined;
            if(operation.success && operation.data.name!=="show_today_plan"){
              const cmd=operation.data;
              if(cmd.name==="set_voice")api.voice.setEnabled(cmd.on);
              const target=cmd.name==="point_at"?cmd.target:data.target;
              if(target){
                const available=document.querySelector('[data-eden-target="'+CSS.escape(target)+'"]');
                character.pointAt(available?target:cmd.name==="navigate"?"nav-subjects":"nav-practice");
                if(cmd.name==="point_at"){
                  await director.play([{say:data.reply}]);
                  if(/show me how|lost/i.test(question)&&!request.signal.aborted&&page===location.href){
                    character.pointAt("nav-practice");await director.play([{say:"Practice opens your question bank and practical activities."}]);
                  }
                }
              }
              if(cmd.name!=="point_at") await runReply({script:[{say:data.reply}],suggestions:[]});
              if(request.signal.aborted || page!==location.href)return;
              if(data.href)window.dispatchEvent(new CustomEvent("eden:navigate",{detail:data.href}));
              return;
            }
            if(text==="What's new today?" && data.name) data.reply="Hey "+data.name+"! "+data.reply;
            priorTopic = data.lessonId;
            await runReply({ script: [{ say: data.reply, mood: "speaking" }], suggestions: planHref ? [{id:"today-first",label:"Open first lesson"}] : [] });
          } catch {
            if (!request.signal.aborted && window.location.href === page && !blockedConversation())
              await runReply({ script: [{ say: "I couldn’t reach the study assistant. You can still use the board hints." }], suggestions: [] });
          } finally {
            signal?.removeEventListener("abort", abort);
            if (coachRequest === request) { coachRequest = undefined; if (store.get().mood === "thinking") store.set({ mood: "idle" }); }
          }
        },
        async greet() { await runReply(greeting(gctx)); },
        async ask(text, options = {}) {
          if (options.signal?.aborted || blockedConversation()) return undefined;
          if (/^(?:(?:hey|okay|ok)\s+)?(?:eden\s+)?(?:stop(?: listening)?|be quiet|mute|end (?:the )?call|enough)(?:\s+(?:eden|please))*[.! ]*$/i.test(text.trim())) {
            endConversation();
            return undefined;
          }
          if ((isPlanRequest(text) || isNavigationRequest(text)) && document.querySelector("[data-eden-owner]")) { await api.guide.discuss(text, {}, options.signal); return; }
          if (planHref && /^(yes|open it|let.s start)[.! ]*$/i.test(text)) { await api.guide.choose("today-first"); return; }
          const active = learning?.path === window.location.pathname ? learning.handler : undefined;
          const intent = matchIntent(text, gctx);
          const reply = active ? null : respond(intent, gctx);
          if (!active && /^\/(home|class|subjects|practice|results)(?:\/|$)/.test(window.location.pathname) &&
              (intent.type === 'unknown' || intent.type === 'unscoped-study' ||
               (['open-subject','help'].includes(intent.type) && /^(what|why|how|could you explain|explain|is |does |can you explain)/i.test(text.trim())))) {
            await api.guide.discuss(text, {}, options.signal); return undefined;
          }
          const handle = active ?? (reply?.unknown ? handlers.onUnknown : undefined);
          if (handle) {
            director.cancel(); store.set({ mood: 'thinking', suggestions: [] });
            try { await handle(text, gctx, options); } finally { if (store.get().mood === 'thinking') store.set({ mood: 'idle' }); }
            return undefined;
          }
          if (!reply) return undefined;
          const ran = await runReply(reply);
          return ran ? reply.action : undefined;
        },
        async choose(id) {
          if (id === "today-first" && planHref) { const href = planHref; planHref = undefined; if (/^\/(subjects|lesson)\//.test(href)) window.dispatchEvent(new CustomEvent("eden:navigate", {detail:href})); return; }
          if (id.startsWith('equip:')) { setRewards(equipItem(store.get().rewards ?? emptyRewards(), id.slice(6))); store.set({ suggestions: [] }); return; }
          if (id === 'teach' && current) { await playHelp(coach.teach(current), [...(current.method?.length ? [{ id: 'method:0', label: 'Show me the method' }] : []), { id: 'retry', label: "Got it, I'll try" }]); return; }
          if (id.startsWith('method:') && current) {
            const i = Number(id.slice(7)); const m = coach.method(current, i);
            await playHelp(m.script, m.hasNext ? [{ id: `method:${i + 1}`, label: 'Next step' }] : [{ id: 'retry', label: "Got it, I'll try" }]);
            return;
          }
          if (id === 'retry') { director.cancel(); store.set({ suggestions: [], bubble: null }); return; }
          await runReply(respond(intentFromSuggestion(id), gctx));
        },
        endConversation,
        async listen() {
          if (conversation.active) { endConversation(); return; }
          if (blockedConversation()) return;
          director.cancel({ clearScreen: false });
          voice.resume();
          if (!store.get().voiceEnabled) voice.setEnabled(true);
          store.set({ suggestions: [], conversationError: undefined });
          await conversation.start({
            allowed: () => !blockedConversation(),
            ready: () => !director.playing,
            phase: (phase) => store.set({ conversation: phase ?? undefined, listening: phase === 'listening', mood: phase === 'listening' ? 'listening' : phase === 'replying' ? 'thinking' : 'idle' }),
            reply: async (text, signal) => { await api.guide.ask(text, { source: 'voice', signal }); },
            error: (code) => store.set({ conversationError: speechError(code) }),
          });
        },
      },
      rewards: {
        get: () => store.get().rewards ?? emptyRewards(),
        load: (saved) => setRewards({ ...emptyRewards(), ...saved }),
        record: (ev) => { const items = record(ev); if (items.length) { void director.play(celebrate(items), { endMood: 'happy' }); store.set({ suggestions: items.slice(0, 2).map((i) => ({ id: `equip:${i.id}`, label: `Wear ${i.name}` })) }); } return items; },
        equip: (id) => setRewards(equipItem(store.get().rewards ?? emptyRewards(), id)),
        unequip: (slot) => setRewards(unequipSlot(store.get().rewards ?? emptyRewards(), slot)),
        setHandlers: (h) => { rewardHandlers = h; },
      },
      voice: {
        setEnabled: (on) => { if (!on) endConversation(); voice.setEnabled(on); }, setChoice: (v) => voice.setChoice(v), setVolume: (v) => voice.setVolume(v),
        pause: () => { endConversation(); voice.pause(); }, resume: () => voice.resume(), resumeBlocked: () => voice.resumeBlocked(),
        choices: () => voice.availableChoices(),
      },
    };
    const ask = api.guide.ask;
    api.guide.ask = async (text, options) => {
      const owner = document.querySelector<HTMLElement>("[data-eden-owner]")?.dataset.edenOwner;
      const before = store.get().bubble?.key;
      const action = await ask(text, options);
      const bubble = store.get().bubble;
      if (bubble && before !== bubble.key && !options?.signal?.aborted) rememberTurn(owner, text, bubble.text);
      return action;
    };
    return { store, voice, cursor, director, coach, api, syncOwner };
}

export function TutorProvider({ children, debug = false, voiceDefaultOn = true }: { children: React.ReactNode; debug?: boolean; voiceDefaultOn?: boolean }) {
  const [eng] = useState(() => createEngine(debug, voiceDefaultOn));
  const pathname=usePathname();
  useEffect(()=>{eng.syncOwner();},[eng,pathname]);
  const [, bump] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {                                            // voices load late in some browsers
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const h = () => bump();
    window.speechSynthesis.addEventListener?.('voiceschanged', h);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', h);
  }, []);

  useEffect(() => {                                            // never talk over someone typing a private field
    const h = (e: FocusEvent) => { if (isPrivateField(e.target)) { eng.api.guide.endConversation(); eng.director.cancel({ clearScreen: false }); } };
    const hide = () => { if (document.hidden) eng.api.guide.endConversation(); };
    document.addEventListener('focusin', h);
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('focusin', h); document.removeEventListener('visibilitychange', hide); eng.api.guide.endConversation(); };
  }, [eng]);

  useEffect(() => {                                            // eyes follow the student's own pointer (mouse, touch, keyboard focus)
    let raf = 0; let px = 0; let py = 0;
    const look = () => { raf = 0; if (!eng.cursor.shown) buddyBridge.lookAt(px, py); };
    const at = (x: number, y: number) => { px = x; py = y; if (!raf) raf = requestAnimationFrame(look); };
    const move = (e: PointerEvent) => at(e.clientX, e.clientY);
    const focus = (e: FocusEvent) => { if (e.target instanceof HTMLElement) { const r = e.target.getBoundingClientRect(); at(r.left + r.width / 2, r.top + r.height / 2); } };
    const leave = () => { const b = registry.point('buddy'); if (b && !eng.cursor.shown) buddyBridge.lookAt(b.x, b.y); };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerdown', move, { passive: true });
    document.addEventListener('focusin', focus);
    document.documentElement.addEventListener('mouseleave', leave);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('pointermove', move); document.removeEventListener('pointerdown', move); document.removeEventListener('focusin', focus); document.documentElement.removeEventListener('mouseleave', leave); };
  }, [eng]);

  useEffect(() => {                                            // voice is ON by default: browsers need one tap/key first, then it resumes by itself
    const h = () => { if (eng.store.get().voiceBlocked) eng.voice.resumeBlocked(); };
    document.addEventListener('pointerdown', h, { passive: true }); document.addEventListener('keydown', h);
    return () => { document.removeEventListener('pointerdown', h); document.removeEventListener('keydown', h); };
  }, [eng]);


  return <Ctx.Provider value={eng}>{children}</Ctx.Provider>;
}

/** The on-screen part: Eden (bottom-left), speech bubble, choices, ask box, voice controls, tutor cursor, highlights. */
export function TutorStage({ size: sizeProp, dataSaver = false }: { size?: number; dataSaver?: boolean }) {
  const eng = useEngine();
  const tutor = eng.api;
  const state = useTutorState();
  const [settings, setSettings] = useState(false);
  const [still, setStill] = useState(() => {
    try { return localStorage.getItem("eden.buddy.still") === "true"; } catch { return false; }
  });
  const pathname = usePathname();
  const liveClass = pathname === '/class';
  const lessonView = pathname === '/sample' || liveClass || pathname === '/class/board' || /^\/lesson\/[^/]+$/.test(pathname);
  const accessView = /^\/(signup|signin|forgot|resend|reset|verify)\/?$/.test(pathname);
  const learner = lessonView || /^\/(home|subjects|practice|results|account)(?:\/|$)/.test(pathname);
  const dockRef = useGuidanceDock(pathname, learner, eng.cursor);

  useEffect(() => () => tutor.guide.endConversation(), [pathname, tutor]);
  const [askText, setAskText] = useState('');
  const [narrow, setNarrow] = useState(false);
  const askRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const gearRef = useRef<HTMLButtonElement>(null);
  const size = sizeProp ?? (narrow ? 48 : 62);
  useEffect(() => { const mq = window.matchMedia('(max-width: 520px)'); const f = () => setNarrow(mq.matches); f(); mq.addEventListener?.('change', f); return () => mq.removeEventListener?.('change', f); }, []);

  // settings close when the student taps anywhere else (or presses Escape)
  useEffect(() => {
    if (!settings) return;
    const down = (e: PointerEvent) => { const t = e.target as Node; if (panelRef.current?.contains(t) || gearRef.current?.contains(t)) return; setSettings(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setSettings(false); };
    document.addEventListener('pointerdown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [settings]);

  const reduced = !!document.querySelector('[data-eden-reduced=true]') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const choices = tutor.voice.choices();
  const suggestions = state.suggestions ?? [];
  const voiceLabel = !state.voiceEnabled ? "Voice off" : state.voiceBlocked ? "Tap to resume voice" :
    state.voiceEngine === 'elevenlabs' ? "ElevenLabs voice" :
    state.voiceEngine === 'browser' ? "Using device voice" :
    state.voiceEngine === 'silent' ? "Audio unavailable · text only" : "Voice ready";
  const send = () => { const t = askText.trim(); setAskText(''); if (t) { tutor.guide.endConversation(); void tutor.guide.ask(t); } };
  // ONE tap turns the voice on or off (no second "activate" step). Turning it on speaks right away.
  const toggleVoice = () => {
    const next = !state.voiceEnabled;
    tutor.voice.setEnabled(next);
    if (next) void tutor.play([{ say: "Voice is on. I'll read things out for you.", mood: 'happy', holdMs: 200 }], { keepScreen: true });
  };

  if (/^\/mocks(?:\/|$)/.test(pathname)) return null;
  return (
    <>
      <style>{TUTOR_CSS}</style>
      <Overlay cursor={eng.cursor} state={state} />
      <div ref={dockRef} data-testid="tutor-group"
        data-learner-dock={learner ? (lessonView ? "lesson" : "floating") : undefined}
        className={"eden-assistant " + (lessonView ? "tutor-stage--lesson" : accessView ? "tutor-stage--access" : "tutor-stage--page")}>
        <div data-testid="tutor-dock" className="eden-dock">
          <EdenCharacter size={size} interactive={learner} onOpen={() => askRef.current?.focus()} mood={state.mood}>
            <EdenDress equipped={state.rewards?.equipped} size={size}>
              <Buddy key={String(still)} mood={state.mood} size={size} reducedMotion={reduced || still} dataSaver={dataSaver || still} />
            </EdenDress>
          </EdenCharacter>
          <form className="eden-ask" data-testid="tutor-ask" onSubmit={e => {e.preventDefault(); send();}}>
            <input ref={askRef} data-tutor-id="tutor.ask-button" data-testid="tutor-ask-input"
              aria-label={`Ask ${TUTOR_NAME}`} placeholder={`Ask ${TUTOR_NAME}…`} maxLength={450} autoComplete="off"
              value={askText} onChange={e => setAskText(e.target.value)} />
            {(!askText.trim() || state.conversation) && tutor.guide.canListen() &&
              <button type="button" className="eden-talk" data-testid="tutor-mic" aria-pressed={!!state.conversation}
                title="Your browser may process mic audio online." aria-describedby="mic-notice"
                aria-label={state.conversation ? "End voice conversation" : "Start voice conversation"}
                onClick={() => void tutor.guide.listen()}>
                <svg viewBox="0 0 24 24" aria-hidden="true">{state.conversation ? <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/> :
                  <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/></>}</svg>
              </button>}
            {askText.trim() && <button className="eden-send" type="submit" data-testid="tutor-ask-send" aria-label="Send question">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>
            </button>}
            <button type="button" title={voiceLabel} data-tutor-id="tutor.voice-button" data-testid="tutor-voice-button"
              aria-pressed={state.voiceEnabled} aria-label={state.voiceEnabled ? "Turn voice off" : "Turn voice on"} onClick={toggleVoice}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>{state.voiceEnabled ? <path d="M16 8a6 6 0 0 1 0 8m3-10a9 9 0 0 1 0 12"/> : <path d="m16 10 5 5m0-5-5 5"/>}</svg>
            </button>
            <button type="button" ref={gearRef} data-testid="tutor-settings-button" title="Voice and Buddy settings"
              aria-label="Voice and Buddy settings" aria-expanded={settings} onClick={() => setSettings(!settings)}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="white"/><circle cx="15" cy="17" r="2" fill="white"/></svg>
            </button>
          </form>
        </div>
        {tutor.guide.canListen() && <small id="mic-notice" className="eden-mic-notice">Your browser may process mic audio online.</small>}
        {state.voiceBlocked && <button data-testid="tutor-resume-voice" onClick={() => tutor.voice.resumeBlocked()} style={btn(true)}>Resume voice</button>}
        <small className="voice-notice" role="status" data-testid="tutor-conversation-status">{state.conversationError ?? (state.conversation === "listening" ? "Listening…" : state.conversation ? "Buddy is responding…" : "")}</small>
        {state.voiceEnabled && !settings && !state.voiceBlocked &&
          (state.voiceEngine === 'browser' || state.voiceEngine === 'silent') &&
          <small className="voice-notice" role="status">{voiceLabel}</small>}
        {(state.bubble || suggestions.length > 0 || settings) && (
          <div data-testid="tutor-stack">
          {settings && (
            <div ref={panelRef} data-testid="tutor-voice-panel" style={{ pointerEvents: 'auto', background: 'var(--eden-surface, #fff)', border: '1px solid var(--line)', borderRadius: 12, padding: 10, display: 'grid', gap: 8, minWidth: 200, font: '14px system-ui, sans-serif', color: 'var(--ink)', boxShadow: '0 8px 24px rgba(40,20,90,.18)' }}>
              <strong>Voice and Buddy</strong>
              <label className="eden-motion"><input type="checkbox" checked={still} onChange={event => {
                setStill(event.target.checked);
                try { localStorage.setItem("eden.buddy.still", String(event.target.checked)); } catch { /* Session only. */ }
              }}/> Use a still character</label>
              <div role="radiogroup" aria-label="Voice" style={{ display: 'grid', gap: 4 }}>
                {choices.map((c) => (
                  <label key={c.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="radio" name="eden-voice" checked={state.voiceChoice === c.id} onChange={() => tutor.voice.setChoice(c.id)} /> {c.label}
                  </label>
                ))}
              </div>
              <label>Volume <input type="range" min={0} max={1} step={0.05} value={state.volume} onChange={(e) => tutor.voice.setVolume(parseFloat(e.target.value))} /></label>
              <div data-testid="tutor-voice-engine" style={{ fontSize: 12, color: 'var(--muted)' }}>
                {voiceLabel}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button onClick={() => (state.paused ? tutor.voice.resume() : tutor.voice.pause())} style={btn(false)}>{state.paused ? 'Resume' : 'Pause'}</button>
                <button onClick={() => tutor.stop()} style={btn(false)}>Stop</button>
              </div>
            </div>
          )}
          {!settings && state.bubble && (
            <div role="status" aria-live="polite" data-testid="tutor-bubble" key={state.bubble.key}
              style={{ pointerEvents: 'auto', boxSizing: 'border-box', maxWidth: '100%', background: 'var(--eden-surface, #fff)', color: 'var(--ink)', border: '1.5px solid var(--accent)', borderRadius: 16, padding: '10px 12px',
                font: '500 15px/1.35 system-ui, sans-serif', boxShadow: '0 8px 24px rgba(40,20,90,.18)' }}>
              <div>{state.bubble.text}</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                {state.coaching && <button data-testid="tutor-not-now" onClick={() => tutor.dismissCoach()} style={btn(false)}>Not now</button>}
                <button data-testid="tutor-close" aria-label="Close message" onClick={() => tutor.stop()} style={btn(false)}>Close</button>
              </div>
            </div>
          )}
          {!settings && suggestions.length > 0 && (
            <div data-testid="tutor-suggestions" style={{ pointerEvents: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {suggestions.map((c) => (<button key={c.id} data-testid={`tutor-suggestion-${c.id}`} data-tutor-id={`suggestion.${c.id}`} onClick={() => void tutor.guide.choose(c.id)} style={btn(true)}>{c.label}</button>))}
            </div>
          )}
        </div>
      )}
      </div>
    </>
  );
}

const btn =(primary: boolean): React.CSSProperties => ({
  font: '600 13px system-ui, sans-serif', padding: '7px 11px', borderRadius: 999, cursor: 'pointer',
  border: '1.5px solid var(--accent)', background: primary ? 'var(--accent)' : '#fff', color: primary ? '#fff' : 'var(--accent)',
});
