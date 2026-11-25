'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { SEEN, VISIT, YEAR, readList, writeCookie } from '@/lib/cookies';
import { API_URL } from '@/lib/site';

// Counts one site visit per browser session, and one per game page. Without accepted cookies nothing
// is saved in the browser, so a reload counts as a new visit and unique visitors are not counted.
export default function VisitTracker({ consent }) {
  const path = usePathname();
  const memory = useRef(new Set());

  useEffect(() => {
    if (consent === undefined) return; // cookie not read yet
    const accepted = consent === 'all';
    const session = new Set([...memory.current, ...(accepted ? readList(VISIT) : [])]);
    const seen = accepted ? readList(SEEN) : new Set();
    const slug = path.match(/^\/play\/([^/]+)\/?$/)?.[1];

    for (const key of slug ? ['site', slug] : ['site']) {
      const visit = !session.has(key);
      const visitor = accepted && !seen.has(key);
      session.add(key);
      if (accepted) seen.add(key);
      if (!visit && !visitor) continue;
      fetch(`${API_URL}/visit`, {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: key === 'site' ? null : key, visit, visitor }),
      }).catch(() => {});
    }

    memory.current = session;
    if (accepted) {
      writeCookie(VISIT, [...session].join('|'));
      writeCookie(SEEN, [...seen].join('|'), YEAR);
    }
  }, [path, consent]);

  return null;
}
