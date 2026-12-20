import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import NextTopLoader from 'nextjs-toploader'
import { Toaster } from '@/lib/toast'
import { MotionProvider } from '@/components/MotionProvider'
import { AppInstall } from '@/components/AppInstall'
import { KeyboardInsets } from '@/components/KeyboardInsets'
import { AppSplash, SPLASH_SCRIPT } from '@/components/AppSplash'
import { ACCENTS, ACCENT_STORAGE_KEY, DEFAULT_ACCENT, THEME_COLOR_DARK, THEME_COLOR_LIGHT } from '@/lib/theme'
import splash from '@/lib/splash-screens.json'
import './globals.css'

// Font locali: nessuna richiesta esterna durante build o navigazione.
// Evita il fetch build-time da Google Fonts (che su alcuni ambienti Windows
// fa crashare Node nello store certificati) e garantisce build riproducibili.
const manrope = localFont({
  src: './fonts/manrope.woff2',
  display: 'swap',
  variable: '--font-manrope',
  weight: '200 800',
  style: 'normal',
})

const fraunces = localFont({
  src: './fonts/fraunces.woff2',
  display: 'swap',
  variable: '--font-fraunces',
  weight: '100 900',
  style: 'normal',
})

export const metadata: Metadata = {
  title: 'Casa Nostra',
  description: 'Gestione spese condivise',
  applicationName: 'Casa Nostra',
  formatDetection: { telephone: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Casa Nostra',
    // Senza un'immagine per le misure esatte dello schermo, iOS avvia l'app
    // su uno schermo vuoto finché non arriva la pagina.
    startupImage: splash.screens.map(({ width, height, ratio }) => ({
      url: `/splash/${width}x${height}@${ratio}x.png`,
      media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
    })),
  },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    // iOS vuole un PNG pieno, senza trasparenza (generato da
    // scripts/generate-icons.mjs).
    apple: { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  viewportFit: 'cover',
  // Android/Chrome: la tastiera accorcia il layout viewport, così le barre in
  // fondo e i campi restano sopra di essa senza calcoli. iOS lo ignora: lì ci
  // pensa <KeyboardInsets> con --keyboard-inset.
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLOR_LIGHT },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLOR_DARK },
  ],
}

// Anche la barra di sistema segue il tema manuale, già prima del primo paint.
const themeColors = JSON.stringify(Object.fromEntries(
  ACCENTS.map((a) => [a.id, [a.bgLight, a.bgDark]]),
))
const themeInitScript = `(function(){try{
  var d=document.documentElement,t=localStorage.getItem('theme'),a=localStorage.getItem('${ACCENT_STORAGE_KEY}');
  var colors=${themeColors};
  if(t==='dark'||t==='light') d.dataset.theme=t;
  if(Object.prototype.hasOwnProperty.call(colors,a)&&a!=='${DEFAULT_ACCENT}') d.dataset.accent=a;
  function sync(){
    var pair=colors[d.dataset.accent||'${DEFAULT_ACCENT}'];
    document.querySelectorAll('meta[name="theme-color"]').forEach(function(meta){
      var dark=d.dataset.theme?d.dataset.theme==='dark':meta.media.indexOf('dark')>=0;
      meta.content=pair[dark?1:0];
    });
  }
  sync();
  document.addEventListener('DOMContentLoaded',sync);
}catch(e){}})();`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // `suppressHydrationWarning`: data-theme e data-accent li scrive lo script
    // qui sotto prima dell'idratazione, quindi non sono nell'HTML del server.
    // Vale solo per gli attributi di <html>, non per i figli.
    <html lang="it" className={`h-full ${manrope.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
      </head>
      <body className="min-h-full text-foreground antialiased">
        <AppSplash />
        <NextTopLoader color="var(--accent)" showSpinner={false} height={2} />
        <KeyboardInsets />
        <AppInstall><MotionProvider>{children}</MotionProvider></AppInstall>
        <Toaster />
      </body>
    </html>
  )
}
