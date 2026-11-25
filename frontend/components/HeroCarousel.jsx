'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

// One slide per game. Each video plays once, silently, then the next game takes over. The cover is in
// the server HTML for a fast first paint; videos are skipped (and nothing rotates by itself) for
// visitors who ask for reduced motion or data saving.
export default function HeroCarousel({ slides }) {
  const [index, setIndex] = useState(0);
  const [motion, setMotion] = useState(false);
  const [showing, setShowing] = useState(false); // the current video has a frame on screen
  const bars = useRef([]);
  const failTimer = useRef(null);
  const slide = slides[index] || slides[0];
  const many = slides.length > 1;

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMotion(!reduce && !navigator.connection?.saveData);
  }, []);

  const go = useCallback((i) => {
    const next = (i + slides.length) % slides.length;
    // Same slide: the video element stays, so hiding it here would never be undone.
    if (next === index) return;
    clearTimeout(failTimer.current);
    bars.current.forEach((el) => { if (el) el.style.transform = 'scaleX(0)'; });
    setShowing(false);
    setIndex(next);
  }, [index, slides.length]);

  useEffect(() => () => clearTimeout(failTimer.current), []);

  // Progress is written straight to the element so the video does not re-render the page 4 times a second.
  const progress = (e) => {
    const v = e.currentTarget;
    if (bars.current[index] && v.duration) bars.current[index].style.transform = `scaleX(${v.currentTime / v.duration})`;
  };

  return (
    <section className="hero has-hero" aria-roledescription="carousel" aria-label="Games">
      <div className="hero-media">
        <img key={slide.slug} className="hero-still" src={slide.poster} alt={`${slide.title} gameplay`} width="1600" height="900" fetchPriority="high" />
        {motion && slide.video && (
          <video
            key={slide.video} className={showing ? 'on' : ''} src={slide.video} autoPlay muted playsInline preload="auto" aria-hidden="true"
            loop={!many}
            onPlaying={() => setShowing(true)}
            onTimeUpdate={progress}
            onEnded={() => go(index + 1)}
            onError={() => { if (many) failTimer.current = setTimeout(() => go(index + 1), 6000); }}
          />
        )}
      </div>

      {many && (
        <div className="hero-tabs" role="group" aria-label="Choose a game">
          {slides.map((s, i) => (
            <button key={s.slug} type="button" aria-pressed={i === index} onClick={() => go(i)}>
              <span className="track"><i ref={(el) => { bars.current[i] = el; }} /></span>
              <b>{s.title}</b>
            </button>
          ))}
        </div>
      )}

      <div key={slide.slug} className="wrap hero-body reveal">
        <p className="hero-meta">
          {slide.featured && <span className="badge hot">Featured game</span>}
          <span className="badge">{slide.genre}</span>
        </p>
        <h1>{slide.title}</h1>
        <p className="lede">{slide.description}</p>
        <div className="hero-actions">
          <Link href={slide.href} className="btn btn-play btn-lg"><span className="ico-play" aria-hidden="true" />Play free</Link>
          <Link href={`${slide.href}#about`} className="btn btn-lg">Game details</Link>
        </div>
      </div>
    </section>
  );
}
