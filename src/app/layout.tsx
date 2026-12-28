import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans, Libre_Baskerville, Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'
import './themes.css'
import { Providers } from '@/components/providers'

const font = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-app' })
// Only downloaded when a style that uses them is picked
const plex = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-plex', preload: false })
const serif = Libre_Baskerville({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-serif', preload: false })

// Applies the saved style before first paint, so the page doesn't flash the default look.
// The landing page at "/" always opens in Minimal.
const restoreLook = `try{var s=JSON.parse(localStorage.getItem('money-prefs')).state,d=document.documentElement.dataset;if(s.style)d.style=s.style;if(s.accent)d.accent=s.accent}catch(e){}if(location.pathname==='/')document.documentElement.dataset.style='minimal'`

export const metadata: Metadata = {
  title: 'Kanakupaaru',
  description: 'Personal finance tracker',
  appleWebApp: { capable: true, title: 'Kanakupaaru', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  maximumScale: 1,
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f6fa' },
    { media: '(prefers-color-scheme: dark)', color: '#101018' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${font.variable} ${plex.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: restoreLook }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
