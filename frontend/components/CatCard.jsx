'use client';
import { useRouter } from 'next/navigation';

export default function CatCard({ cat }) {
  const router = useRouter();
  return (
    <div
      className="cat-card"
      style={{ '--grad': cat.grad }}
      onClick={() => router.push(`/browse?genre=${encodeURIComponent(cat.name)}`)}
    >
      <div className="cat-icon">{cat.icon}</div>
      <div className="cat-name">{cat.name}</div>
      <div className="cat-count">{cat.count.toLocaleString()} games</div>
    </div>
  );
}
