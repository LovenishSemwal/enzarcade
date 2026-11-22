import { getJam, getDevelopers } from '@/lib/api';
import JamDetailClient from './JamDetailClient';

export default async function JamDetailPage({ params }) {
  try {
    const [res, devsRes] = await Promise.all([getJam(params.id), getDevelopers()]);
    return <JamDetailClient data={res} developers={devsRes.developers} />;
  } catch {
    return <div className="container empty"><b>Jam not found</b></div>;
  }
}
