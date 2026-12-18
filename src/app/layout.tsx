import type { Metadata, Viewport } from 'next';
import { Nunito } from 'next/font/google';
import { SerwistClientProvider } from '@/components/shared/SerwistClientProvider';
import './globals.css';

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  display: 'swap',
  variable: '--font-nunito',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://sakti-tani.vercel.app'),
  title: {
    default: 'Sakti, Usaha Tani Lebih Terarah',
    template: '%s | Sakti',
  },
  description:
    'Sakti membantu petani mencatat usaha, menghitung modal per kilogram, memantau cuaca BMKG, dan menyusun laporan keuangan usaha standar UMKM.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#173d25',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={nunito.variable}>
      <body className="font-sans antialiased">
        <SerwistClientProvider>{children}</SerwistClientProvider>
      </body>
    </html>
  );
}
