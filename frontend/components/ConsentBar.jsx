'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CONSENT, SEEN, VISIT, YEAR, writeCookie } from '@/lib/cookies';

export default function ConsentBar({ value, onChange }) {
  const path = usePathname();
  if (value !== null || path.startsWith('/admin')) return null; // null = read, no choice yet
  const choose = (v) => {
    writeCookie(CONSENT, v, YEAR);
    if (v !== 'all') { writeCookie(SEEN, '', 0); writeCookie(VISIT, '', 0); }
    onChange(v);
  };
  return (
    <div className="consent" role="dialog" aria-label="Cookie choice">
      <p>
        <strong>Cookies on Enz Arcade.</strong> Accept to let us count unique visitors and, when ads show,
        let Google personalise them. Games work either way.{' '}<Link href="/privacy#cookies">Privacy policy</Link>
      </p>
      <div className="row">
        <button type="button" className="btn btn-play btn-sm" onClick={() => choose('all')}>Accept cookies</button>
        <button type="button" className="btn btn-sm" onClick={() => choose('essential')}>Essential only</button>
      </div>
    </div>
  );
}
