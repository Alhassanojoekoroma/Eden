import type { Metadata } from "next";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import "./portal.css";
import "./learning.css";
import "./widgets.css";
import "./tutor.css";
import "./assessment.css";
export const metadata: Metadata = {
  title: { default: "EDEN · Interactive exam practice", template: "%s · EDEN" },
  description:
    "Work through original, visual exam-style lessons for learners in Sierra Leone.",
  applicationName: "EDEN",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
