"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SubjectChoices } from "./subject-choices";
import { send } from "./api";

export function ManageSubjects({
  choices,
  initial,
  primary,
  track,
  topic,
  topics,
  experience,
}: {
  choices: [string, string][];
  initial: string[];
  primary: string;
  track: string;
  topic: string;
  topics: { id: string; subject: string }[];
  experience: string;
}) {
  const [chosen, setChosen] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function save() {
    if (busy || !chosen.length) return;
    const subject = chosen.includes(primary) ? primary : chosen[0];
    const target =
      topics.find((t) => t.subject === subject && t.id === topic) ??
      topics.find((t) => t.subject === subject);
    if (!target) return;
    setBusy(true);
    try {
      await send(
        "/api/v1/me/profile",
        {
          trackCode: track,
          subjectCode: subject,
          subjectCodes: chosen,
          topicId: target.id,
          experience,
          consent: true,
        },
        "PUT",
      );
      router.replace("/home");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <form
      className="form-stack manage-subjects"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <SubjectChoices subjects={choices} chosen={chosen} onChange={setChosen} />
      <div className="actions">
        <button className="button" disabled={!chosen.length || busy}>
          {busy ? "Saving…" : "Save subjects"}
        </button>
        <Link href="/home">Cancel</Link>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
