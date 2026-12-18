import type { Metadata } from 'next';
import { SaktiAppProvider } from '@/components/app/SaktiAppProvider';
import { AppShell } from '@/components/app/AppShell';

export const metadata: Metadata = {
  title: {
    default: 'Beranda',
    template: '%s | Sakti',
  },
  robots: { index: false, follow: false },
};

export default function AppAreaLayout({ children }: { children: React.ReactNode }) {
  return (
    <SaktiAppProvider>
      <AppShell>{children}</AppShell>
    </SaktiAppProvider>
  );
}
