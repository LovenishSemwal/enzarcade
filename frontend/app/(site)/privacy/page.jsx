import Link from 'next/link';

export const metadata = {
  title: 'Privacy policy',
  description: 'What Enz Arcade collects, how ads and cookies work, and the choices you have.',
  alternates: { canonical: '/privacy' },
};

export default function Privacy() {
  return (
    <div className="wrap page">
      <h1>Privacy policy</h1>
      <div className="prose" style={{ marginTop: 20 }}>
        <p>This page explains what happens to your data when you use Enz Arcade. We keep it as small as we can.</p>
        <h2>What we collect</h2>
        <p>We do not ask you to create an account or give us your name or email. Our servers keep standard logs (IP address, browser type, pages requested) to run the site and block abuse. We count how many times each game is played, without tying the count to you.</p>
        <h2>Ads and cookies</h2>
        <p>We show ads served by Google AdSense. Google and its partners use cookies and similar technology to show ads and measure them. If you choose personalised ads, Google may use your browsing history to pick ads. If you choose non-personalised only, ads are based on the page you are viewing, not your history.</p>
        <p>You can change your choice by clearing this site&apos;s data in your browser, which shows the choice again. You can also manage Google ad settings at <a href="https://adssettings.google.com" rel="noopener noreferrer">adssettings.google.com</a> and read how Google uses data at <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer">policies.google.com/technologies/partner-sites</a>.</p>
        <h2>What stays on your device</h2>
        <p>We store your ad choice in your browser&apos;s local storage. Games may save your progress or settings in your browser too. That data stays on your device.</p>
        <h2>Children</h2>
        <p>Enz Arcade is a general audience site. We do not knowingly collect personal information from children.</p>
        <h2>Changes and contact</h2>
        <p>If this policy changes, we update this page. Questions? See the <Link href="/contact">contact page</Link>.</p>
      </div>
    </div>
  );
}
