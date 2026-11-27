import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Our Date Nights',
    short_name: 'Date Nights',
    start_url: '/',
    display: 'standalone',
    background_color: '#8a1538',
    theme_color: '#8a1538',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    // Lets the installed app appear in the Android share sheet; links arrive as /?url=… or /?text=…
    share_target: {
      action: '/',
      method: 'GET',
      params: { title: 'title', text: 'text', url: 'url' },
    },
  } as MetadataRoute.Manifest;
}
