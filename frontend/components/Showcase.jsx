'use client';
import { useState } from 'react';

export default function Showcase({ title, images }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <div className="show-main">
        <img src={images[i]} alt={`${title} gameplay, image ${i + 1} of ${images.length}`} width="1600" height="900" loading="lazy" />
      </div>
      {images.length > 1 && (
        <div className="show-thumbs">
          {images.slice(0, 5).map((src, n) => (
            <button key={src} type="button" aria-pressed={n === i} aria-label={`Show image ${n + 1}`} onClick={() => setI(n)}>
              <img src={src} alt="" width="320" height="180" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
