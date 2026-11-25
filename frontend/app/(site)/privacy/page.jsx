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
        <p>We do not ask you to create an account or give us your name or email. Our servers keep standard logs (IP address, browser type, pages requested) to run the site and block abuse.</p>
        <p>We count visits to the website and to each game page, and how often each game is played. We keep these as totals and daily numbers, not as a record of who visited. To stop repeat counting, your IP address is held in the server&apos;s memory for up to a minute and is not saved with the counts.</p>
        <h2 id="cookies">Cookies</h2>
        <p>When you first visit, you choose between accepting cookies and essential only. These are the cookies we set ourselves:</p>
        <ul>
          <li><strong>enz_consent</strong> (1 year): remembers your cookie choice. Set with either choice.</li>
          <li><strong>enz_seen</strong> (1 year): lists the pages already counted, so you are counted as a new visitor only once. Only if you accept.</li>
          <li><strong>enz_visit</strong> (until you close the browser): lists the pages already counted in this visit. Only if you accept.</li>
        </ul>
        <p>None of them holds an ID, name or email. With essential only, we still count the visit, without saving anything in your browser for it.</p>
        <h2>Ads</h2>
        <p>When ads are shown, they are served by Google AdSense. Google and its partners use cookies and similar technology to show ads and measure them. If you accept cookies, Google may use your browsing history to pick ads. With essential only, we ask Google for non-personalised ads, based on the page you are viewing and not your history.</p>
        <p>You can change your choice at any time with &quot;Cookie settings&quot; at the bottom of the page. You can also manage Google ad settings at <a href="https://adssettings.google.com" rel="noopener noreferrer">adssettings.google.com</a> and read how Google uses data at <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer">policies.google.com/technologies/partner-sites</a>.</p>
        <h2>What stays on your device</h2>
        <p>Apart from the cookies above, games may save your progress or settings in your browser&apos;s storage. That data stays on your device.</p>
        <h2>Children</h2>
        <p>Enz Arcade is a general audience site. We do not knowingly collect personal information from children.</p>
        <h2>Changes and contact</h2>
        <p>If this policy changes, we update this page. Questions? See the <Link href="/contact">contact page</Link>.</p>
      </div>
    </div>
  );
}
