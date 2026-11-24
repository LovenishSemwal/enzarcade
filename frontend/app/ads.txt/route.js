import { getSettings } from '@/lib/api';

export const revalidate = 300;

// AdSense requires /ads.txt at the site root. Built from the publisher ID saved in admin settings.
export async function GET() {
  const s = await getSettings();
  const pub = String(s.adsenseClient || '').replace(/^ca-/, '');
  const body = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : '# Ads are not configured yet.\n';
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
