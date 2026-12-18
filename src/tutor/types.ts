// EDEN Tutor Kit - shared types. No dependencies.

import type { RewardState } from './rewards';

/** The tutor's name, spoken in onboarding. Change here only. */
export const TUTOR_NAME = 'Eden';

export type Mood =
  | 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy' | 'proud'
  | 'encouraging' | 'confused' | 'sleepy' | 'celebrating' | 'pointing';

// Exactly the values of the BuddyMood enum inside create_eden_buddy.riv
export const MOODS: Mood[] = [
  'idle', 'listening', 'thinking', 'speaking', 'happy', 'proud',
  'encouraging', 'confused', 'sleepy', 'celebrating', 'pointing',
];

/** Where on the target the cursor tip lands. x,y are 0..1 of the target's box. Default {x:.5,y:.6}. */
export interface Anchor { x: number; y: number }

/** Things the tutor can do on screen. Targets are ids that exist in the DOM as data-tutor-id="...". */
export type Action =
  | { a: 'point'; target: string; anchor?: Anchor }          // glide the tutor cursor to the target and stay there
  | { a: 'click'; target: string }                            // glide there and play a click pulse (does NOT click for the student)
  | { a: 'highlight'; targets: string[]; style?: 'ring' | 'glow' | 'good' | 'bad' }   // good = green, bad = red (wrong choice)
  | { a: 'sparkle'; target: string }                          // little burst of stars on the target (correct answer, reward)
  | { a: 'connect'; from: string; to: string }                // dashed animated arrow between two targets
  | { a: 'clear' };                                           // remove cursor, rings, arrows

/** One beat = optional actions + optional speech, played in order. */
export interface Beat {
  say?: string;          // text shown in the bubble AND spoken when voice is on
  mood?: Mood;           // Buddy mood while this beat plays (default: speaking if say, else unchanged)
  actions?: Action[];
  holdMs?: number;       // pause after the beat (default 350)
}
export type Script = Beat[];

export interface Hint {
  say: string;
  actions?: Action[];
  revealsAnswer?: boolean; // only hints with this flag may contain the final answer
}

export interface TutorQuestion {
  id: string;
  /** What Buddy reads aloud when the question opens. Must NOT contain the answer. */
  speak: string;
  /** Optional: highlight/point when the question opens (e.g. ring the equation). */
  introActions?: Action[];
  /** Ladder of hints. Index 0 = first coaching hint. Authored text, no AI call. */
  hints: Hint[];
  /** Authored wrong-answer diagnosis. Used instead of the ladder when it matches. */
  misconceptions?: { id: string; hint: Hint }[];
  /** Multiple choice: the options (ids). Lets the linter check that EVERY wrong option has its own explanation. */
  options?: { id: string; correct?: boolean }[];
  /** Multiple choice: why THIS wrong option is wrong, in words about this question (not generic). Shown instantly on tap. */
  optionFeedback?: Record<string, Hint>;
  /** "I don't get it": teach the idea first (define the terms in this question, give characteristics/analogy). 2+ beats. */
  teach?: { say: string; actions?: Action[] }[];
  /** "Show me the method": worked steps for THIS question, ending just before the final answer. 3+ steps. */
  method?: Hint[];
  /** One short sentence said after a correct answer. */
  explain?: string;
  /** Final answer strings. Used ONLY by the leak guard to stop speech that reveals the answer. */
  answers?: string[];
  /** 'exam' = Buddy stays silent (no narration, no feedback, no coaching). */
  mode?: 'learn' | 'exam';
}

export interface ResultInfo {
  correct: boolean;
  misconceptionId?: string;
  /** Multiple choice: which option the student tapped (key of optionFeedback). */
  optionId?: string;
  /** data-tutor-id of what the student tapped/typed in: gets a red ring (wrong) or green ring + sparkles (correct). */
  targetId?: string;
}

export interface TutorState {
  mood: Mood;
  speaking: boolean;
  bubble: { text: string; key: number } | null;
  highlights: { id: string; style: 'ring' | 'glow' | 'good' | 'bad' }[];
  connectors: { from: string; to: string }[];
  voiceEnabled: boolean;
  voiceBlocked: boolean;      // browser refused to play audio: show "Tap to resume voice"
  voiceChoice: 'female' | 'male' | 'voice1' | 'voice2';
  volume: number;             // 0..1
  paused: boolean;
  coaching: boolean;          // Buddy stepped in on his own (shows the "Not now" button)
  /** Which voice is really speaking: 'elevenlabs' (natural), 'browser' (robotic fallback), 'silent' (voice off / blocked). */
  voiceEngine?: 'elevenlabs' | 'browser' | 'silent';
  suggestions?: Suggestion[]; // tappable choices Eden offers ("Continue Mathematics")
  sparkles?: { key: number; x: number; y: number }[];
  rewards?: RewardState;
  listening?: boolean;        // microphone is open during this turn
  conversation?: 'listening' | 'replying';
  conversationError?: string;
}

export interface Suggestion { id: string; label: string }
