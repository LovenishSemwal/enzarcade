import { getThreads, getDevelopers, getJams } from '@/lib/api';
import CommunityClient from './CommunityClient';

export default async function CommunityPage() {
  const [tRes, dRes, jRes] = await Promise.all([getThreads(), getDevelopers(), getJams({ status: 'soon' })]);
  return (
    <CommunityClient
      threads={tRes.threads}
      developers={dRes.developers}
      upcomingJams={jRes.jams}
    />
  );
}
