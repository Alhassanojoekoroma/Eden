import type { Metadata } from 'next';
import { Alert, Card, PageHeader } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What PastPaper Salone stores about you, and what it does not.',
};

/**
 * Privacy note (PRD section 16, Threat Model section 7).
 *
 * NPSE and BECE students may be children, so data minimisation is the design,
 * not a policy bolted on afterwards. This page describes what the code actually
 * does — every claim here maps to a field that exists or does not exist.
 */
export default function PrivacyPage() {
  return (
    <div className="shell max-w-3xl">
      <PageHeader
        title="Privacy"
        description="Written plainly, because some of the students using this are children."
      />

      <Alert tone="info" className="mb-5">
        This describes the software as built. Before real student data is collected at scale, the
        project must complete the legal and institutional review required in Sierra Leone, including
        for participants under 18.
      </Alert>

      <Card className="mb-5">
        <h2 className="text-title">What we store</h2>
        <ul className="mt-3 space-y-2 text-body leading-relaxed text-ink-muted">
          <li>The name you chose to be called</li>
          <li>Your email address, so you can sign in and reset your password</li>
          <li>Your password, stored only as a one-way hash — we cannot read it</li>
          <li>The examination you said you are preparing for, if you told us</li>
          <li>Papers and guides you saved</li>
          <li>Quizzes you generated, your answers and your scores</li>
          <li>Which papers you opened, so we can show your recent activity</li>
          <li>Your conversations with the study assistant</li>
        </ul>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">What we do not collect</h2>
        <ul className="mt-3 space-y-2 text-body leading-relaxed text-ink-muted">
          <li>Your age or date of birth</li>
          <li>Your school, class or teacher</li>
          <li>Your home address, phone number or location</li>
          <li>Your photograph</li>
          <li>Anything from other apps or sites you use</li>
        </ul>
        <p className="mt-4 text-caption leading-relaxed text-ink-subtle">
          There are no advertising trackers or third-party analytics scripts on this site.
        </p>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">Who can see your activity</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          No other student can see your saved items, quiz results, progress or conversations. Every
          request for that information is checked against who you are signed in as, on the server.
          Changing an address in your browser will not show you someone else&apos;s work.
        </p>
      </Card>

      <Card className="mb-5">
        <h2 className="text-title">Security records</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          We keep a record of security-relevant events such as failed sign-in attempts, so we can
          spot someone trying to break into accounts. Those records identify a connection using a
          short scrambled code rather than storing your network address, and they never contain your
          messages.
        </p>
      </Card>

      <Card>
        <h2 className="text-title">Keeping data only as long as needed</h2>
        <p className="mt-2 text-body leading-relaxed text-ink-muted">
          Sign-in sessions expire automatically. Password reset links stop working after one hour,
          and changing your password signs you out everywhere.
        </p>
        <p className="mt-3 text-body leading-relaxed text-ink-muted">
          A retention period for conversations and activity history must be set before this platform
          is used with real students; it has not been finalised yet, and we are not going to pretend
          otherwise.
        </p>
      </Card>
    </div>
  );
}
