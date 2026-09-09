/**
 * Minimal class-name joiner. Kept dependency-free: on a low-bandwidth target
 * every kilobyte of client JavaScript has to earn its place.
 */
export type ClassValue = string | number | bigint | boolean | null | undefined | ClassValue[];

export function cn(...values: ClassValue[]): string {
  const out: string[] = [];

  for (const value of values) {
    if (!value) continue;
    // `true` reaches here from a stray `cond && cond2` — it is never a class name.
    if (value === true) continue;
    if (Array.isArray(value)) {
      const nested = cn(...value);
      if (nested) out.push(nested);
    } else {
      out.push(String(value));
    }
  }

  return out.join(' ');
}
