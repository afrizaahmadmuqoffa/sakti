import type { Metadata } from 'next';
import { DaftarClient } from '@/components/auth/DaftarClient';

export const metadata: Metadata = {
  title: 'Daftar Gratis',
  description: 'Buat akun Sakti gratis dalam 2 langkah singkat dengan pengaturan wilayah BMKG ADM4.',
};

export default function DaftarPage() {
  return <DaftarClient />;
}
