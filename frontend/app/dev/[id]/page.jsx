import { getDeveloper, getDevelopers } from '@/lib/api';
import DevClient from './DevClient';

export default async function DevPage({ params }) {
  try {
    const [res, allDevs] = await Promise.all([getDeveloper(params.id), getDevelopers()]);
    return <DevClient data={res} developers={allDevs.developers} />;
  } catch {
    return <div className="container empty"><b>Developer not found</b></div>;
  }
}
