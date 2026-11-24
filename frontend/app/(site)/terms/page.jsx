export const metadata = {
  title: 'Terms of use',
  description: 'The terms for using Enz Arcade and playing its games.',
  alternates: { canonical: '/terms' },
};

export default function Terms() {
  return (
    <div className="wrap page">
      <h1>Terms of use</h1>
      <div className="prose" style={{ marginTop: 20 }}>
        <p>By using Enz Arcade you agree to these terms.</p>
        <h2>Playing the games</h2>
        <p>The games are free for personal, non-commercial play. They are provided as they are, with no promise that they will always be available or free of bugs.</p>
        <h2>Our content</h2>
        <p>The games, artwork, text and code on this site belong to us. Please do not copy, re-host or resell them, or frame them on other sites, without our written permission.</p>
        <h2>Fair use</h2>
        <p>Do not try to break the site, overload it, or cheat the ads, for example by clicking ads repeatedly or using bots.</p>
        <h2>Downloads</h2>
        <p>Where we offer an Android or other download, install it only from this site. We cannot vouch for copies from anywhere else.</p>
        <h2>Changes</h2>
        <p>We may change the site, the games or these terms at any time. Continued use means you accept the current terms.</p>
      </div>
    </div>
  );
}
