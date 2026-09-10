/**
 * Learner illustrations for the landing page.
 *
 * Inline SVG rather than images: three of these load on the hero, and a student on
 * a metered connection should not pay for photographs to be told what the product
 * is. All three together are a few kilobytes, they scale without a second asset,
 * and they inherit the palette rather than shipping their own.
 *
 * Deliberately geometric and unspecific. These stand for a stage of schooling, not
 * for a particular child, and drawing a recognisable individual would be both a
 * worse illustration and a worse idea.
 *
 * All three share one 200×200 viewBox and the same baseline, so the hero can
 * cross-fade between them without anything appearing to jump.
 */

const SKIN = '#8D5524';
const SKIN_DARK = '#6F4218';

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 200 200"
      role="presentation"
      focusable="false"
      className="h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* A soft disc behind every learner, so the three occupy the same footprint. */}
      <circle cx="100" cy="100" r="92" className="fill-lavender" />
      {children}
    </svg>
  );
}

/** NPSE — primary school. Smallest figure, satchel, one exercise book. */
export function NpseLearner() {
  return (
    <Frame>
      <g>
        {/* body */}
        <path d="M62 176c0-26 17-44 38-44s38 18 38 44z" className="fill-primary" />
        {/* arms */}
        <rect x="58" y="140" width="14" height="30" rx="7" fill={SKIN} />
        <rect x="128" y="140" width="14" height="30" rx="7" fill={SKIN} />
        {/* head */}
        <circle cx="100" cy="112" r="24" fill={SKIN} />
        {/* hair */}
        <path d="M76 108a24 24 0 0 1 48 0 40 40 0 0 0-48 0z" fill={SKIN_DARK} />
        {/* exercise book held in front */}
        <rect x="80" y="150" width="40" height="28" rx="3" className="fill-surface-raised" />
        <rect x="80" y="150" width="40" height="6" rx="3" className="fill-primary-hover" />
        <rect x="86" y="162" width="28" height="3" rx="1.5" className="fill-line" />
        <rect x="86" y="169" width="20" height="3" rx="1.5" className="fill-line" />
      </g>
    </Frame>
  );
}

/** BECE — junior secondary. Taller, backpack strap, a stack of two books. */
export function BeceLearner() {
  return (
    <Frame>
      <g>
        <path d="M60 176c0-30 18-50 40-50s40 20 40 50z" className="fill-primary" />
        {/* backpack strap */}
        <path d="M84 132c6 16 6 28 4 44" stroke="#2B1C86" strokeWidth="7" fill="none" strokeLinecap="round" />
        <rect x="54" y="136" width="14" height="34" rx="7" fill={SKIN} />
        <rect x="132" y="136" width="14" height="34" rx="7" fill={SKIN} />
        <circle cx="100" cy="104" r="26" fill={SKIN} />
        <path d="M74 100a26 26 0 0 1 52 0 44 44 0 0 0-52 0z" fill={SKIN_DARK} />
        {/* two books under one arm */}
        <rect x="122" y="150" width="38" height="12" rx="2" className="fill-surface-raised" />
        <rect x="122" y="150" width="38" height="4" rx="2" className="fill-success" />
        <rect x="126" y="162" width="38" height="12" rx="2" className="fill-surface-raised" />
        <rect x="126" y="162" width="38" height="4" rx="2" className="fill-warning" />
      </g>
    </Frame>
  );
}

/** WASSCE — senior secondary. Tallest, collared shirt, notes and a calculator. */
export function WassceLearner() {
  return (
    <Frame>
      <g>
        <path d="M58 176c0-32 19-54 42-54s42 22 42 54z" className="fill-primary" />
        {/* collar */}
        <path d="M88 124l12 14 12-14-12-6z" className="fill-surface-raised" />
        <rect x="52" y="132" width="14" height="36" rx="7" fill={SKIN} />
        <rect x="134" y="132" width="14" height="36" rx="7" fill={SKIN} />
        <circle cx="100" cy="98" r="27" fill={SKIN} />
        <path d="M73 94a27 27 0 0 1 54 0 46 46 0 0 0-54 0z" fill={SKIN_DARK} />
        {/* revision notes */}
        <rect x="66" y="146" width="34" height="30" rx="3" className="fill-surface-raised" />
        <rect x="72" y="154" width="22" height="3" rx="1.5" className="fill-line" />
        <rect x="72" y="161" width="22" height="3" rx="1.5" className="fill-line" />
        <rect x="72" y="168" width="14" height="3" rx="1.5" className="fill-line" />
        {/* calculator */}
        <rect x="112" y="150" width="26" height="30" rx="4" fill="#2B1C86" />
        <rect x="117" y="155" width="16" height="7" rx="2" className="fill-lavender" />
        <circle cx="119" cy="168" r="2.2" className="fill-surface-raised" />
        <circle cx="126" cy="168" r="2.2" className="fill-surface-raised" />
        <circle cx="133" cy="168" r="2.2" className="fill-surface-raised" />
        <circle cx="119" cy="175" r="2.2" className="fill-surface-raised" />
        <circle cx="126" cy="175" r="2.2" className="fill-surface-raised" />
        <circle cx="133" cy="175" r="2.2" className="fill-surface-raised" />
      </g>
    </Frame>
  );
}

export const LEARNERS = [
  { level: 'NPSE', caption: 'Preparing for NPSE', Illustration: NpseLearner },
  { level: 'BECE', caption: 'Preparing for BECE', Illustration: BeceLearner },
  { level: 'WASSCE', caption: 'Preparing for WASSCE', Illustration: WassceLearner },
] as const;
