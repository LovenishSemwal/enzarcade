'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import ConsentBar from './ConsentBar';

const AdsContext = createContext({ enabled: false, settings: {}, requestAd: async () => ({ shown: false }) });
export const useAds = () => useContext(AdsContext);

const SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

// Loads Google's ad script once (only when ads are switched on in admin settings) and wraps
// the Ad Placement API (adBreak) in a promise.
export default function AdsProvider({ settings, children }) {
  const enabled = Boolean(settings?.adsEnabled && settings?.adsenseClient);
  const [consent, setConsent] = useState(undefined); // undefined = not read yet
  const ready = useRef(false);

  useEffect(() => {
    try { setConsent(localStorage.getItem('enz-consent') || null); } catch { setConsent(null); }
  }, []);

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

  const value = useMemo(() => ({ enabled, settings, requestAd }), [enabled, settings, requestAd]);

  return (
    <AdsContext.Provider value={value}>
      {children}
      <ConsentBar value={consent} onChange={setConsent} show={enabled} />
    </AdsContext.Provider>
  );
}
