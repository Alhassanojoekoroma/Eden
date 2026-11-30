import { Mark } from "@/components/brand";
export default function Loading() {
  return (
    <main id="main" className="account-panel" aria-busy="true">
      <Mark/>
      <p role="status">Loading EDEN…</p>
    </main>
  );
}
