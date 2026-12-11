import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'FCN Unimaid — Fellowship of Christian Nurses',
    short_name: 'FCN Unimaid',
    description:
      'Official digital home for the Fellowship of Christian Nurses, University of Maiduguri Chapter — fellowship, administration, and institutional archives.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f4f8f5',
    theme_color: '#064b2e',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
