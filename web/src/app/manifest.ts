import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kalaga — Enciclopédia Viva & Tracker 100% GTA VI',
    short_name: 'Kalaga',
    description:
      'Enciclopédia Viva, Mapa Interativo de Leonida e Tracker 100% offline-ready para Grand Theft Auto VI.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0E0D11',
    theme_color: '#0E0D11',
    orientation: 'portrait-primary',
    lang: 'pt-BR',
    icons: [
      {
        src: '/icons/icon-192.svg',
        sizes: '192x192',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
    share_target: {
      action: '/sync/share',
      method: 'POST',
      enctype: 'multipart/form-data',
      params: {
        title: 'title',
        text: 'text',
        url: 'url',
        files: [
          {
            name: 'screenshot',
            accept: ['image/jpeg', 'image/png', 'image/webp', 'image/*'],
          },
        ],
      },
    },
  };
}
