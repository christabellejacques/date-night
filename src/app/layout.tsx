import type { Metadata, Viewport } from 'next';
import '@fontsource/gloock/400.css';
import '@fontsource-variable/dm-sans/index.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Our Date Nights',
  description: 'Our shared deck of date ideas: draw a card, save TikToks, and ask Claude for more.',
  appleWebApp: { capable: true, title: 'Date Nights', statusBarStyle: 'black-translucent' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#8a1538',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
