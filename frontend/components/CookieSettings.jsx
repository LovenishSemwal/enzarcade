'use client';
// Reopens the cookie banner so the choice can be changed.
export default function CookieSettings() {
  return <button type="button" className="link-button" onClick={() => window.dispatchEvent(new Event('enz:cookies'))}>Cookie settings</button>;
}
