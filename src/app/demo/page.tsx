import { redirect } from 'next/navigation';

// Demo guest mode disabled by founder: all visitors sign in / register directly.
export default function DemoPage() {
  redirect('/login');
}
