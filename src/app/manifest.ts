import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kanakupaaru',
    short_name: 'Kanakupaaru',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#f6f6fa',
    theme_color: '#5b3fd6',
    icons: [
      { src: '/icon', sizes: '512x512', type: 'image/png' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  }
}
