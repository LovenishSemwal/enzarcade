// Turns "Keys: action" lines from games.json into keycaps. Lines without ":" stay as text.
export default function Controls({ text }) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  return (
    <ul className="keys">
      {lines.map((line) => {
        const i = line.indexOf(':');
        if (i < 1) return <li key={line}><span className="plain">{line}</span></li>;
        const parts = line.slice(0, i).trim().split(/\s+/);
        // "W A S D" is four keys; "Left click" is one.
        const caps = parts.every((p) => p.length === 1) ? parts : [line.slice(0, i).trim()];
        return (
          <li key={line}>
            <span className="caps">{caps.map((c) => <kbd key={c}>{c}</kbd>)}</span>
            <span className="what">{line.slice(i + 1).trim()}</span>
          </li>
        );
      })}
    </ul>
  );
}
