'use client';
import { useEffect, useRef, useState } from 'react';

// The poster is in the server HTML (fast first paint). The video loads afterwards, and not at all
// for visitors who ask for reduced motion or data saving.
export default function HeroMedia({ poster, video, alt }) {
  const ref = useRef(null);
  const [load, setLoad] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setLoad(Boolean(video) && !reduce && !navigator.connection?.saveData);
  }, [video]);

  const toggle = () => {
    const v = ref.current;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <>
      <div className="hero-media">
        <img src={poster} alt={alt} width="1600" height="900" fetchPriority="high" />
        {load && (
          <video
            ref={ref} src={video} autoPlay muted loop playsInline preload="auto" aria-hidden="true"
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          />
        )}
      </div>
      {load && (
        <button type="button" className="btn btn-sm video-toggle" onClick={toggle}>
          {playing ? 'Pause video' : 'Play video'}
        </button>
      )}
    </>
  );
}
