'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { initMixpanel, trackEvent } from '@/lib/mixpanel';

export function MixpanelProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    // Initialize mixpanel on mount
    initMixpanel();
  }, []);


  useEffect(() => {
    if (pathname === "/" && lastPath.current !== "/") trackEvent("Home Page Viewed");
    lastPath.current = pathname;
  }, [pathname]);

  return <>{children}</>;
}
