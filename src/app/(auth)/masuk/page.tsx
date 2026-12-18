import type { Metadata } from 'next';
import { MasukClient } from '@/components/auth/MasukClient';

export const metadata: Metadata = {
  title: 'Masuk Akun',
  description: 'Masuk ke buku tani Sakti menggunakan email atau nomor HP terdaftar.',
};

export default function MasukPage() {
  const demoAvailable = Boolean(
    process.env.DEMO_ACCOUNT_EMAIL?.trim() && process.env.DEMO_ACCOUNT_PASSWORD
  );
  return <MasukClient demoAvailable={demoAvailable} />;
}
