import type { SVGProps } from 'react';

/**
 * Icon set.
 *
 * Authored rather than pulled from a library: the product needs about twenty
 * glyphs, and a consistent 24px grid with a 1.5 stroke keeps them coherent
 * without shipping an icon package to a student on a metered connection.
 *
 * Every icon is stroke-based, inherits `currentColor`, and is hidden from
 * assistive technology by default — the accessible name belongs to the control
 * that contains it. Pass a `title` only when an icon is genuinely standalone.
 */

export type IconName =
  | 'search'
  | 'library'
  | 'papers'
  | 'sparkle'
  | 'practice'
  | 'guide'
  | 'bookmark'
  | 'bookmark-filled'
  | 'download'
  | 'offline'
  | 'progress'
  | 'home'
  | 'settings'
  | 'signout'
  | 'menu'
  | 'close'
  | 'chevron-right'
  | 'chevron-left'
  | 'check'
  | 'cross'
  | 'info'
  | 'warning'
  | 'lock'
  | 'clock'
  | 'external'
  | 'plus'
  | 'more';

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  /** Pixel size on a 24px grid. */
  size?: number;
  /** Supply only when the icon carries meaning no nearby text provides. */
  title?: string;
}

const PATHS: Record<IconName, React.ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  library: (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H9v16H5.5A1.5 1.5 0 0 1 4 18.5z" />
      <path d="M9 4h4.5A1.5 1.5 0 0 1 15 5.5v13a1.5 1.5 0 0 1-1.5 1.5H9z" />
      <path d="m17.2 6.6 2.2 12.1" />
    </>
  ),
  papers: (
    <>
      <path d="M7 3.5h7.5L19 8v11a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5z" />
      <path d="M14 3.5V8h4.5" />
      <path d="M9 13h6M9 16.5h4" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5 13.7 9l5.3 1.7-5.3 1.7L12 18l-1.7-5.6L5 10.7 10.3 9z" />
      <path d="M18.5 16.5 19 18l1.5.5-1.5.5-.5 1.5-.5-1.5L16.5 18l1.5-.5z" />
    </>
  ),
  practice: (
    <>
      <path d="M5 6.5A1.5 1.5 0 0 1 6.5 5H9" />
      <rect x="9" y="3.5" width="6" height="3" rx="1" />
      <path d="M15 5h2.5A1.5 1.5 0 0 1 19 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5V9" />
      <path d="m8.5 12.5 1.8 1.8 3.7-3.8" />
      <path d="M8.5 17.5h7" />
    </>
  ),
  guide: (
    <>
      <path d="M4.5 5.5A1.5 1.5 0 0 1 6 4h5v15.5H6a1.5 1.5 0 0 0-1.5 1.5z" />
      <path d="M19.5 5.5A1.5 1.5 0 0 0 18 4h-5v15.5h5a1.5 1.5 0 0 1 1.5 1.5z" />
      <path d="M11 4v15.5" />
    </>
  ),
  bookmark: <path d="M6.5 4.5h11v15.5l-5.5-4-5.5 4z" />,
  'bookmark-filled': <path d="M6.5 4.5h11v15.5l-5.5-4-5.5 4z" fill="currentColor" />,
  download: (
    <>
      <path d="M12 4v10.5" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M5 19h14" />
    </>
  ),
  offline: (
    <>
      <path d="M12 4v9" />
      <path d="m8 9.5 4 4 4-4" />
      <path d="M4.5 16v2.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V16" />
    </>
  ),
  progress: (
    <>
      <path d="M4.5 19.5V13" />
      <path d="M9.5 19.5V8" />
      <path d="M14.5 19.5v-8" />
      <path d="M19.5 19.5V4.5" />
    </>
  ),
  home: (
    <>
      <path d="m4 10.5 8-6.5 8 6.5" />
      <path d="M6 9.5V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="2.75" />
      <path d="M19.1 14a1.4 1.4 0 0 0 .28 1.55l.05.05a1.7 1.7 0 1 1-2.4 2.4l-.05-.05a1.4 1.4 0 0 0-1.55-.28 1.4 1.4 0 0 0-.85 1.29v.14a1.7 1.7 0 1 1-3.4 0v-.07a1.4 1.4 0 0 0-.92-1.29 1.4 1.4 0 0 0-1.55.28l-.05.05a1.7 1.7 0 1 1-2.4-2.4l.05-.05a1.4 1.4 0 0 0 .28-1.55 1.4 1.4 0 0 0-1.29-.85h-.14a1.7 1.7 0 1 1 0-3.4h.07a1.4 1.4 0 0 0 1.29-.92 1.4 1.4 0 0 0-.28-1.55l-.05-.05a1.7 1.7 0 1 1 2.4-2.4l.05.05a1.4 1.4 0 0 0 1.55.28h.07a1.4 1.4 0 0 0 .85-1.29v-.14a1.7 1.7 0 1 1 3.4 0v.07a1.4 1.4 0 0 0 .85 1.29 1.4 1.4 0 0 0 1.55-.28l.05-.05a1.7 1.7 0 1 1 2.4 2.4l-.05.05a1.4 1.4 0 0 0-.28 1.55v.07a1.4 1.4 0 0 0 1.29.85h.14a1.7 1.7 0 1 1 0 3.4h-.07a1.4 1.4 0 0 0-1.29.85z" />
    </>
  ),
  signout: (
    <>
      <path d="M14.5 4.5H17A1.5 1.5 0 0 1 18.5 6v12a1.5 1.5 0 0 1-1.5 1.5h-2.5" />
      <path d="M11 8.5 14.5 12 11 15.5" />
      <path d="M14.5 12h-9" />
    </>
  ),
  menu: <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />,
  close: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  'chevron-right': <path d="m10 6.5 5.5 5.5L10 17.5" />,
  'chevron-left': <path d="M14 6.5 8.5 12l5.5 5.5" />,
  check: <path d="m5.5 12.5 4.5 4.5 8.5-9" />,
  cross: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 11v5.5" />
      <path d="M12 7.75v.5" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4.5 20.5 19.5h-17z" />
      <path d="M12 10v4" />
      <path d="M12 16.75v.5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="1.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  external: (
    <>
      <path d="M13.5 5h5.5v5.5" />
      <path d="M19 5l-7 7" />
      <path d="M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
    </>
  ),
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  more: (
    <>
      <circle cx="6" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.25" fill="currentColor" stroke="none" />
    </>
  ),
};

export function Icon({ name, size = 20, title, className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      {...props}
    >
      {PATHS[name]}
    </svg>
  );
}
