import { redirect } from 'next/navigation';
import { requireSuperadmin } from '@/lib/admin/auth';
import AdminDashboard from '@/components/admin/AdminDashboard';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const auth = await requireSuperadmin();
  if (!auth.ok) {
    redirect('/');
  }
  return <AdminDashboard adminEmail={auth.email} />;
}
