'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import ConsentBar from './ConsentBar';
import VisitTracker from './VisitTracker';
import { CONSENT, readCookie } from '@/lib/cookies';

const AdsContext = createContext({ enabled: false, settings: {}, requestAd: async () => ({ shown: false }), prepareReward: () => {} });
export const useAds = () => useContext(AdsContext);

const SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

// Loads Google's ad script once (only when ads are switched on in admin settings) and wraps
// the Ad Placement API (adBreak) in a promise.
export default function AdsProvider({ settings, children }) {
  const enabled = Boolean(settings?.adsEnabled && settings?.adsenseClient);
  const [consent, setConsent] = useState(undefined); // undefined = not read yet
  const ready = useRef(false);

  useEffect(() => {
    setConsent(readCookie(CONSENT));
    const reopen = () => setConsent(null);
    window.addEventListener('enz:cookies', reopen);
    return () => window.removeEventListener('enz:cookies', reopen);
  }, []);

  // Also applies a changed choice after the ad script has loaded.
  useEffect(() => {
    if (window.adsbygoogle) window.adsbygoogle.requestNonPersonalizedAds = consent === 'all' ? 0 : 1;
  }, [consent]);

  useEffect(() => {
    if (!enabled || consent === undefined || document.getElementById('enz-adsense')) return;
    const w = window;
    w.adsbygoogle = w.adsbygoogle || [];
    // Personalised ads only after the visitor accepts.
    w.adsbygoogle.requestNonPersonalizedAds = consent === 'all' ? 0 : 1;
    w.adBreak = w.adConfig = (o) => { w.adsbygoogle.push(o); };
    const s = document.createElement('script');
    s.id = 'enz-adsense';
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = `${SCRIPT}?client=${encodeURIComponent(settings.adsenseClient)}`;
    s.dataset.adClient = settings.adsenseClient;
    s.dataset.adFrequencyHint = '30s';
    if (settings.adTestMode) s.dataset.adbreakTest = 'on';
    s.onload = () => { ready.current = true; };
    document.head.appendChild(s);
    w.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  }, [enabled, consent, settings]);

  // Resolves when the ad finished or was skipped; never rejects and never hangs.
  const requestAd = useCallback((type, name, { onBefore, onAfter } = {}) => new Promise((resolve) => {
    if (!enabled || typeof window.adBreak !== 'function' || !ready.current) return resolve({ shown: false });
    let shown = false;
    let settled = false;
    const finish = (info) => { if (!settled) { settled = true; clearTimeout(guard); resolve({ shown, info }); } };
    const guard = setTimeout(() => { if (!shown) finish(); }, 10000);
    window.adBreak({
      type, name,
      beforeAd: () => { shown = true; onBefore?.(); },
      afterAd: () => { onAfter?.(); },
      adBreakDone: finish,
    });
  }), [enabled]);

  // Reward ads. onReady only fires when an ad is really available; call the function it gives
  // from the player's "watch ad" action. onDone(true) means they watched to the end.
  // With no ad to show, Google skips every callback but adBreakDone: that is onUnavailable, not onDone.
  const prepareReward = useCallback((name, { onReady, onUnavailable, onBefore, onAfter, onDone }) => {
    if (!enabled || typeof window.adBreak !== 'function' || !ready.current) return;
    let offered = false;
    let viewed = false;
    window.adBreak({
      type: 'reward',
      name,
      beforeReward: (showAd) => { offered = true; onReady(showAd); },
      beforeAd: () => onBefore?.(),
      afterAd: () => onAfter?.(),
      adViewed: () => { viewed = true; },
      adDismissed: () => { viewed = false; },
      adBreakDone: () => (offered ? onDone(viewed) : onUnavailable?.()),
    });
  }, [enabled]);

  const value = useMemo(() => ({ enabled, settings, requestAd, prepareReward }), [enabled, settings, requestAd, prepareReward]);

  return (
    <AdsContext.Provider value={value}>
      {children}
      <VisitTracker consent={consent} />
      <ConsentBar value={consent} onChange={setConsent} />
    </AdsContext.Provider>
  );
}
