"use client";
import { clearStudyAccess } from "./study-cache";
export function ClearStudyButton() {
  return (
    <button className="text-button" onClick={clearStudyAccess}>
      Sign out
    </button>
  );
}
