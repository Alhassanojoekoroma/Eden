import Link from "next/link";
import { Brand } from "@/components/brand";
export default function NotFound() {
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
      </header>
      <main id="main" className="account-panel">
        <h1>Lesson unavailable.</h1>
        <p>
          This page may have moved or may belong to another learning account.
        </p>
        <Link className="button" href="/home">
          My learning
        </Link>
      </main>
    </div>
  );
}
