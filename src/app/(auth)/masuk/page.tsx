import type { Metadata } from 'next';
import { MasukClient } from '@/components/auth/MasukClient';

export const metadata: Metadata = {
  title: 'Masuk Akun',
  description: 'Masuk ke buku tani Sakti menggunakan email atau nomor HP terdaftar.',
};

export default function MasukPage() {
  return <MasukClient demoAvailable />;
}
