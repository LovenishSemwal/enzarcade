'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAds } from './AdsProvider';
import { API_URL, formatCount } from '@/lib/site';

export default function GamePlayer({ slug, title, cover, frameUrl, orientation, preroll, plays }) {
  const { enabled, requestAd, prepareReward } = useAds();
  const showReward = useRef(null);
  const [phase, setPhase] = useState('idle'); // idle | ad | playing
  const [run, setRun] = useState(0);
  const [fs, setFs] = useState(false);
  const [immersive, setImmersive] = useState(false); // phones: the game covers the whole screen
  const stage = useRef(null);
  const frame = useRef(null);

  const start = useCallback(async () => {
    if (phase !== 'idle') return;
    // An embedded player is too small to use on a phone. CSS full screen also works on iPhone,
    // which has no element fullscreen API.
    if (window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-height: 600px)').matches) {
      setImmersive(true);
      // Android turns to landscape by itself, but only in real full screen; elsewhere the rotate prompt shows.
      if (orientation !== 'portrait' && screen.orientation?.lock && stage.current?.requestFullscreen) {
        stage.current.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => {});
      }
    }
    fetch(`${API_URL}/games/${slug}/play`, { method: 'POST', keepalive: true }).catch(() => {});
    if (enabled && preroll) {
      setPhase('ad');
      await requestAd('start', `${slug}-start`);
    }
    setPhase('playing');
  }, [phase, enabled, preroll, requestAd, slug, orientation]);

  // Once play has started the only ads are the rewards a game offers (revive, extra coins), and only when
  // the player taps for one. Games may still post "adBreak" between levels; the site ignores it on purpose.
  // The game shows its button only after "rewardReady".
  useEffect(() => {
    if (phase !== 'playing' || !enabled) return undefined;
    const onMessage = (e) => {
      const win = frame.current?.contentWindow;
      if (!win || e.source !== win || e.data?.source !== 'enz') return;
      const send = (msg) => win.postMessage({ source: 'enz', ...msg }, '*');
      if (e.data.type === 'rewardCheck') {
        if (showReward.current) { send({ type: 'rewardReady', ready: true }); return; }
        prepareReward(`${slug}-reward`, {
          onReady: (fn) => { showReward.current = fn; send({ type: 'rewardReady', ready: true }); },
          onUnavailable: () => send({ type: 'rewardReady', ready: false }),
          onBefore: () => send({ type: 'pause' }),
          onAfter: () => send({ type: 'resume' }),
          onDone: (ok) => { showReward.current = null; send({ type: 'rewardDone', ok }); },
        });
      } else if (e.data.type === 'rewardShow') {
        if (showReward.current) showReward.current();
        else send({ type: 'rewardDone', ok: false });
      }
    };
    window.addEventListener('message', onMessage);
    return () => { window.removeEventListener('message', onMessage); showReward.current = null; };
  }, [phase, enabled, prepareReward, slug]);

  useEffect(() => {
    const onChange = () => setFs(document.fullscreenElement === stage.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!immersive) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [immersive]);

  // Leaving the full-screen game on a phone goes back to the page; the game stops.
  const exitImmersive = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    setImmersive(false); setPhase('idle');
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.current?.requestFullscreen?.().catch(() => {});
  };

  const portrait = orientation === 'portrait';

  return (
    <div className="stage-wrap">
      <div ref={stage} className={`stage${portrait ? ' portrait' : ''}${immersive ? ' immersive' : ''}`}>
        {immersive && (
          <>
            <button type="button" className="btn btn-sm stage-exit" onClick={exitImmersive}>Exit game</button>
            {!portrait && (
              <div className="stage-rotate" role="status">
                <svg viewBox="0 0 64 64" aria-hidden="true"><rect x="18" y="6" width="28" height="52" rx="5" fill="none" stroke="currentColor" strokeWidth="4" /><circle cx="32" cy="50" r="2.5" fill="currentColor" /></svg>
                Turn your phone sideways to play
              </div>
            )}
          </>
        )}
        {phase === 'playing' ? (
          <iframe
            key={run}
            ref={frame}
            src={frameUrl}
            title={`${title} game`}
            allow="fullscreen; autoplay; gamepad; accelerometer; gyroscope; clipboard-write"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups"
            onLoad={() => frame.current?.focus()}
          />
        ) : (
          <div className="stage-cover">
            <img src={cover} alt="" />
            <div className="stage-cover-inner">
              {phase === 'ad' ? (
                <p>Your game starts after this short ad.</p>
              ) : (
                <>
                  <button className="btn btn-play btn-lg" onClick={start}>Play {title}</button>
                  <p>Free. No download needed.</p>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      <div className={`stage-bar${portrait ? ' portrait' : ''}`}>
        <span className="stats">{formatCount(plays)} plays</span>
        <span style={{ display: 'flex', gap: 8 }}>
          {phase === 'playing' && <button className="btn btn-sm" onClick={() => setRun((n) => n + 1)}>Restart</button>}
          <button className="btn btn-sm" onClick={toggleFullscreen} disabled={phase !== 'playing'}>
            {fs ? 'Exit fullscreen' : 'Fullscreen'}
          </button>
        </span>
      </div>
    </div>
  );
}
