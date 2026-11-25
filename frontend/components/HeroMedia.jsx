'use client';
import { useEffect, useState } from 'react';

// The poster is in the server HTML (fast first paint). The video loads afterwards and loops silently
// behind the headline, but not for visitors who ask for reduced motion or data saving.
export default function HeroMedia({ poster, video, alt }) {
  const [load, setLoad] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setLoad(Boolean(video) && !reduce && !navigator.connection?.saveData);
  }, [video]);

  return (
    <div className="hero-media">
      <img src={poster} alt={alt} width="1600" height="900" fetchPriority="high" />
      {load && <video src={video} autoPlay muted loop playsInline preload="auto" aria-hidden="true" />}
    </div>
  );
}
