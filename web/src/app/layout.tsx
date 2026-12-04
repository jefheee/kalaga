import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Inter } from 'next/font/google';
import { KalagaProvider } from '@/components/providers/KalagaProvider';
import { AppShell } from '@/components/shell/AppShell';
import './globals.css';

const barlowCondensed = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-display',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'Kalaga — Enciclopédia & Tracker 100% GTA VI',
  description:
    'Mapa interativo de Leonida, guia sem spoilers e tracker 100% mobile-first para Grand Theft Auto VI.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#110E17',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${barlowCondensed.variable} ${inter.variable}`}
    >
      <head>
        <meta name="color-scheme" content="dark" />
      </head>
      <body>
        <KalagaProvider>
          <AppShell>{children}</AppShell>
        </KalagaProvider>
      </body>
    </html>
  );
}
