import { redirect } from 'next/navigation';

export default function LegacyPublikRedirect() {
  redirect('/dashboard/ibadah');
}
