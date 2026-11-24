import { CONTACT_EMAIL } from '@/lib/site';

export const metadata = {
  title: 'Contact',
  description: 'Report a bug, ask a question or send feedback about Enz Arcade.',
  alternates: { canonical: '/contact' },
};

export default function Contact() {
  return (
    <div className="wrap page">
      <h1>Contact</h1>
      <div className="prose" style={{ marginTop: 20 }}>
        <p>Found a bug, or have feedback on a game? Send us a message and include the game name and the device and browser you used.</p>
        {CONTACT_EMAIL ? (
          <p>Email: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
        ) : (
          <p>The contact email will be listed here soon.</p>
        )}
      </div>
    </div>
  );
}
