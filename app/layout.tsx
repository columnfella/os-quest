import type { Metadata, Viewport } from 'next';
import { Ubuntu, Ubuntu_Mono } from 'next/font/google';
import { loadCourse } from '@/lib/content';
import { THEME_SCRIPT } from '@/lib/theme';
import 'katex/dist/katex.min.css';
import './globals.css';

// Self-hosted by Next.js at build time: no render-blocking request to Google, no layout shift.
// Ubuntu's own typefaces: the site should feel like an Ubuntu desktop
const display = Ubuntu({ weight: ['400', '500', '700'], subsets: ['latin'], display: 'swap', variable: '--font-display' });
const body = Ubuntu({ weight: ['300', '400', '500', '700'], subsets: ['latin'], display: 'swap', variable: '--font-body' });
const mono = Ubuntu_Mono({ weight: ['400', '700'], subsets: ['latin'], display: 'swap', variable: '--font-mono' });

export function generateMetadata(): Metadata {
  const c = loadCourse();
  return { title: c.title, description: c.tagline || c.subtitle || `Practice ${c.title}`, icons: { icon: "/icon.svg" } };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2c001e' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
