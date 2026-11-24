'use client';
import { useEffect, useRef } from 'react';
import { useAds } from './AdsProvider';

// Responsive display banner. Renders nothing until ads are enabled and a slot id is saved in admin.
export default function AdSlot({ className = '' }) {
  const { enabled, settings } = useAds();
  const pushed = useRef(false);
  const slot = settings?.bannerSlot;
  useEffect(() => {
    if (!enabled || !slot || pushed.current) return;
    pushed.current = true;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* blocked */ }
  }, [enabled, slot]);
  if (!enabled || !slot) return null;
  return (
    <div className={className}>
      <div className="ad-label">Advertisement</div>
      <ins
        className="adsbygoogle ad-slot"
        style={{ display: 'block' }}
        data-ad-client={settings.adsenseClient}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
        {...(settings.adTestMode ? { 'data-adtest': 'on' } : {})}
      />
    </div>
  );
}
