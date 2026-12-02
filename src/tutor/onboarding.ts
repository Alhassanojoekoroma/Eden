// Onboarding script. As soon as the student turns the Voice Guide ON, play onboardingScript('guide-on')
// and then, as each screen appears, play the script for that step. Buddy POINTS at the control to use.
// Data-tutor-id values to add in the onboarding screens are listed in INTEGRATION.md.
//
// Rules: never read what the student typed (no names, emails, passwords, phone numbers) EXCEPT the
// nickname they chose to be called, and never speak while an input is focused (see TutorProvider).
import { TUTOR_NAME, type Script } from './types';

export type OnboardingStep = 'guide-on' | 'account' | 'exam' | 'subjects' | 'roadmap' | 'start';

export function onboardingScript(step: OnboardingStep, ctx: { nickname?: string; exam?: string; subjects?: string[] } = {}): Script {
  const n = ctx.nickname ? `, ${ctx.nickname}` : '';
  switch (step) {
    case 'guide-on':
      return [
        { say: `Hi${n}! I'm ${TUTOR_NAME}. I'll guide you step by step.`, mood: 'happy' },
        { say: 'Pick a voice you like. You can turn me off any time.', mood: 'speaking', actions: [{ a: 'point', target: 'onb.voice-choice' }] },
        { say: 'When you are ready, press Continue.', actions: [{ a: 'point', target: 'onb.continue' }] },
      ];
    case 'account':
      return [{ say: 'First, create your account. Take your time. I will not read out anything you type.', mood: 'speaking', actions: [{ a: 'point', target: 'onb.account-form' }] }];
    case 'exam':
      return [{ say: 'Which exam are you preparing for? NPSE, BECE or WASSCE?', mood: 'speaking', actions: [{ a: 'point', target: 'onb.exam-options' }] }];
    case 'subjects':
      return [
        { say: `Great${ctx.exam ? `, ${ctx.exam}` : ''}! Now choose the subjects you want to start with. You can pick more than one.`, mood: 'speaking', actions: [{ a: 'point', target: 'onb.subject-list' }] },
        { say: 'Then press Continue.', actions: [{ a: 'point', target: 'onb.continue' }] },
      ];
    case 'roadmap':
      return [{ say: 'This is your learning roadmap. Each step is a short lesson. Finish one to unlock the next.', mood: 'speaking', actions: [{ a: 'highlight', targets: ['onb.roadmap'] }, { a: 'point', target: 'onb.roadmap' }] }];
    case 'start':
      return [{ say: "You're all set! Let's start your first lesson.", mood: 'celebrating', actions: [{ a: 'point', target: 'onb.start-lesson' }] }];
  }
}
