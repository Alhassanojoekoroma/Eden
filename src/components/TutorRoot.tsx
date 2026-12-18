'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { TutorProvider, TutorStage, useTutor } from '@/tutor';

const subscribe = () => () => {};

function ClassNavigation() {
  const tutor = useTutor();
  const router = useRouter();
  useEffect(() => {
    const navigate = (e: Event) => { const href = (e as CustomEvent<string>).detail; if (typeof href==="string" && /^\/(?:subjects\/|lesson\/|practice(?:[/?]|$))/.test(href)) router.push(href); };
    window.addEventListener('eden:navigate',navigate);
    tutor.guide.setHandlers({
      onAction(action) {
        if (action.type !== 'class') return;
        const query = new URLSearchParams({ topic: action.topic, start: '1' });
        if (action.subjectId) query.set('subject', action.subjectId);
        router.push('/class?' + query);
      },
    }, 'app');
    return () => { window.removeEventListener('eden:navigate', navigate); tutor.guide.setHandlers({}, 'app'); };
  }, [tutor, router]);
  return null;
}

export function TutorRoot({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  if (pathname === '/') return children;
  return (
    <TutorProvider>
      <ClassNavigation />
      {children}
      {mounted && <TutorStage key={pathname} />}
    </TutorProvider>
  );
}
