import type { Metadata, Viewport } from 'next';
import 'katex/dist/katex.min.css';
import './globals.css';
import './fcn-ui.css';
import FcnToastHost from '@/components/fcn-toast';
import FirstVisitGate from '@/components/first-visit-gate';
import { OfflineIndicator } from '@/components/pwa-install';

export const viewport: Viewport = {
  themeColor: '#064b2e',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'FCN Unimaid | Fellowship of Christian Nurses',
  description:
    'Official digital home for the Fellowship of Christian Nurses, University of Maiduguri Chapter — fellowship, administration, and institutional records.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'FCN Unimaid',
  },
  icons: {
    icon: [
      { url: '/favicon.png', sizes: '64x64', type: 'image/png' },
      { url: '/fcn-mark.png', sizes: '256x256', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('fcn_theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`,
          }}
        />
        <FirstVisitGate>{children}</FirstVisitGate>
        <OfflineIndicator />
        <FcnToastHost />
      </body>
    </html>
  );
}
