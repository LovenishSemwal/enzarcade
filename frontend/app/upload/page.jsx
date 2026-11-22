import { getCategories } from '@/lib/api';
import UploadClient from './UploadClient';

export default async function UploadPage() {
  const res = await getCategories();
  return <UploadClient categories={res.categories} />;
}
