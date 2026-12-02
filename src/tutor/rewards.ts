// Rewards: things a student unlocks by answering questions and finishing lessons. Pure logic, no UI, no network.
// Items change how EDEN looks: a colour (skin), a hat, glasses, a scarf. Real redesigned characters need new Rive art
// (see EDEN_Rive_Animator_Brief.md); colours + accessories work today on top of the one .riv file.
export type Slot = 'skin' | 'hat' | 'glasses' | 'neck';
export type Rule = { kind: 'correct' | 'lessons' | 'levels' | 'streak'; n: number };
export interface Item { id: string; name: string; slot: Slot; rule: Rule; hue?: number /* skin: CSS hue-rotate degrees */ }

export const CATALOG: Item[] = [
  { id: 'cap',      name: 'Graduation cap', slot: 'hat',     rule: { kind: 'correct', n: 5 } },
  { id: 'glasses',  name: 'Study glasses',  slot: 'glasses', rule: { kind: 'correct', n: 15 } },
  { id: 'scarf',    name: 'Sunny scarf',    slot: 'neck',    rule: { kind: 'streak', n: 3 } },
  { id: 'crown',    name: 'Level crown',    slot: 'hat',     rule: { kind: 'levels', n: 1 } },
  { id: 'ocean',    name: 'Ocean Eden',     slot: 'skin',    rule: { kind: 'correct', n: 30 }, hue: -75 },
  { id: 'forest',   name: 'Forest Eden',    slot: 'skin',    rule: { kind: 'lessons', n: 5 },  hue: 190 },
  { id: 'sunshine', name: 'Sunshine Eden',  slot: 'skin',    rule: { kind: 'streak', n: 7 },   hue: 135 },
];

export interface RewardState {
  correct: number; lessons: number; levels: number; streak: number; lastDay?: string;
  unlocked: string[]; equipped: Partial<Record<Slot, string>>;
}
export type RewardEvent = { type: 'correct' } | { type: 'lesson-complete' } | { type: 'level-complete' } | { type: 'active-day' };

export const emptyRewards = (): RewardState => ({ correct: 0, lessons: 0, levels: 0, streak: 0, unlocked: [], equipped: {} });

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => dayKey(new Date());
const yesterdayOf = (key: string) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };

export function progressOf(item: Item, s: RewardState): { have: number; need: number; label: string } {
  const have = { correct: s.correct, lessons: s.lessons, levels: s.levels, streak: s.streak }[item.rule.kind];
  const label = { correct: 'correct answers', lessons: 'lessons finished', levels: item.rule.n === 1 ? 'level finished' : 'levels finished', streak: 'days in a row' }[item.rule.kind];
  return { have: Math.min(have, item.rule.n), need: item.rule.n, label };
}

/** Apply one event. Returns the new state and the items that were JUST unlocked (never twice). */
export function recordEvent(prev: RewardState, ev: RewardEvent, day: string = today(), catalog: Item[] = CATALOG): { state: RewardState; unlocked: Item[] } {
  const s: RewardState = { ...prev, unlocked: [...prev.unlocked], equipped: { ...prev.equipped } };
  if (ev.type === 'correct') s.correct += 1;
  if (ev.type === 'lesson-complete') s.lessons += 1;
  if (ev.type === 'level-complete') s.levels += 1;
  if (ev.type === 'active-day' || ev.type === 'correct') {
    if (s.lastDay !== day) { s.streak = s.lastDay && s.lastDay === yesterdayOf(day) ? s.streak + 1 : 1; s.lastDay = day; }
  }
  const unlocked = catalog.filter((it) => !s.unlocked.includes(it.id) && progressOf(it, s).have >= it.rule.n);
  s.unlocked.push(...unlocked.map((u) => u.id));
  return { state: s, unlocked };
}

export function equip(prev: RewardState, id: string, catalog: Item[] = CATALOG): RewardState {
  const it = catalog.find((c) => c.id === id);
  if (!it || !prev.unlocked.includes(id)) return prev;          // cannot wear what is not unlocked
  return { ...prev, equipped: { ...prev.equipped, [it.slot]: id } };
}
export function unequip(prev: RewardState, slot: Slot): RewardState {
  const equipped = { ...prev.equipped }; delete equipped[slot]; return { ...prev, equipped };
}
