import type { Metadata } from "next";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import "./portal.css";
import "./learning.css";
import "./widgets.css";
import "./study.css";
import "./tutor.css";
import "./assessment.css";
import { TutorRoot } from "@/components/TutorRoot";
export const metadata: Metadata = {
  title: { default: "EDEN · Interactive exam practice", template: "%s · EDEN" },
  description:
    "Work through original, visual exam-style lessons for learners in Sierra Leone.",
  applicationName: "EDEN",
  metadataBase: new URL(process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : process.env.AUTH_URL || "http://localhost:3001"),
  icons: { apple: "/brand/icon-180.png", shortcut: "/brand/icon-32.png" },
  openGraph: { title:"EDEN · Interactive exam practice", description:"Study for Sierra Leone’s exams through diagrams, experiments and guided lessons.",images:[{url:"/brand/social.png",width:1200,height:630,alt:"EDEN exam preparation for Sierra Leone"}] },
  twitter: {card:"summary_large_image",images:["/brand/social.png"]},
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <TutorRoot>{children}</TutorRoot>
      </body>
    </html>
  );
}
