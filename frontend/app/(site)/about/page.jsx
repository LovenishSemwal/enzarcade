import Link from 'next/link';

export const metadata = {
  title: 'About Enz Arcade',
  description: 'Enz Arcade is a small arcade of original browser games you can play for free, on desktop and mobile, with no download.',
  alternates: { canonical: '/about' },
};

export default function About() {
  return (
    <div className="wrap page">
      <h1>About Enz Arcade</h1>
      <div className="prose" style={{ marginTop: 20 }}>
        <p>Enz Arcade is a small arcade of browser games. Every game here is made by us, runs in your browser, and is free to play. There is nothing to install and no account to make.</p>
        <p>Games load straight from this site and work on desktop and mobile. When we release an Android version of a game, you will find its download on the game page.</p>
        <h2>How we pay for it</h2>
        <p>The games are free because they show ads, usually a short one before a game starts or between levels. You can read how ads and cookies work on the <Link href="/privacy">privacy page</Link>.</p>
        <h2>Get in touch</h2>
        <p>Found a bug or have an idea for a game? Use the <Link href="/contact">contact page</Link>.</p>
      </div>
    </div>
  );
}
