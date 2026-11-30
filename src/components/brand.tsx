import Link from "next/link";
import Image from "next/image";

export function Mark() {
  return <Image src="/brand/eden-symbol.svg" alt="" width={38} height={38} unoptimized/>;
}
export function Brand({label="EDEN home"}:{label?:string}) {
  return <Link className="brand" href="/" aria-label={label}>
    <Image src="/brand/eden-primary.svg" width={117} height={36} alt="EDEN" unoptimized/>
  </Link>;
}
export type IconName =
  | "eye" | "eye-off" | "mic" | "send"
  | "close"
  | "sound"
  | "mute"
  | "pause"
  | "replay"
  | "check"
  | "book"
  | "compass"
  | "pencil"
  | "help"
  | "exit"
  | "chevron";
const paths: Record<IconName, React.ReactNode> = {
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/></>,
  "eye-off": <><path d="M3 3l18 18M10 5.3A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3 3.8M6.5 6.5A20 20 0 0 0 2 12s3.5 7 10 7c1.9 0 3.6-.6 5.2-1.5"/></>,
  mic: <><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-4 0h8"/></>,
  send: <path d="m3 10 18-7-6 18-3-8-9-3Zm9 3 9-10"/>,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  sound: (
    <>
      <path d="m4 9 4 0 5-4v14l-5-4H4z" />
      <path d="M16 8q4 4 0 8m3-11q7 7 0 14" />
    </>
  ),
  mute: (
    <>
      <path d="m3 9 4 0 5-4v14l-5-4H3z" />
      <path d="m16 9 5 6m0-6-5 6" />
    </>
  ),
  pause: <path d="M8 5v14m8-14v14" />,
  replay: (
    <>
      <path d="M4 11a8 8 0 1 1 2 6M4 5v6h6" />
    </>
  ),
  check: <path d="m5 12 4 4 10-10" />,
  book: (
    <>
      <path d="M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-.6-6 .2-9 2-3-1.8-5-2.6-9-2zM12 7v13" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  pencil: <path d="m4 20 4-1 12-12-3-3L5 16zM14 7l3 3" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.9c-1 .7-1.8 1.3-1.8 2.8m0 2.5v.1" />
    </>
  ),
  exit: <path d="M9 4H4v16h5m3-12 4 4-4 4m-4-4h12" />,
  chevron: <path d="m9 5 7 7-7 7" />,
};
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
export function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.3c1.9-1.8 2.9-4.2 2.9-7.3Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 5-1 6.7-2.5L15.4 17c-.9.6-2 .9-3.4.9-2.6 0-4.9-1.8-5.7-4.1H3v2.6A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.3 13.8a6.2 6.2 0 0 1 0-3.6V7.6H3a10 10 0 0 0 0 8.8z"
      />
      <path
        fill="#EA4335"
        d="M12 6.1c1.5 0 2.8.5 3.9 1.5l2.9-2.9A9.6 9.6 0 0 0 12 2a10 10 0 0 0-9 5.6l3.3 2.6C7.1 7.8 9.4 6.1 12 6.1Z"
      />
    </svg>
  );
}
