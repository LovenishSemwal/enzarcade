import { getJams } from '@/lib/api';
import JamsClient from './JamsClient';

export default async function JamsPage() {
  const res = await getJams();
  return <JamsClient jams={res.jams} />;
}
