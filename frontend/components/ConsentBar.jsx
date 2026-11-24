'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function ConsentBar({ value, onChange, show }) {
  const path = usePathname();
  if (!show || value !== null || path.startsWith('/admin')) return null; // null = read, no choice yet
  const choose = (v) => {
    try { localStorage.setItem('enz-consent', v); } catch { /* private mode */ }
    onChange(v);
  };
  return (
    <div className="consent" role="dialog" aria-label="Ad preferences">
      <p>
        Ads keep these games free. Choose whether Google may use cookies to personalise them.
        {' '}<Link href="/privacy">Privacy policy</Link>
      </p>
      <div className="row">
        <button className="btn btn-play btn-sm" onClick={() => choose('all')}>Allow personalised ads</button>
        <button className="btn btn-sm" onClick={() => choose('essential')}>Non-personalised only</button>
      </div>
    </div>
  );
}
