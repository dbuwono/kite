import './landing.css'

import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Instrument_Serif, Mona_Sans, Poppins } from 'next/font/google'
import type { ReactNode } from 'react'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-poppins' })
const instrument = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: 'italic',
  variable: '--font-instrument',
})
// The app's own two faces, for the phone. It shows only after a scroll, so they must not hold up the hero.
const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  axes: ['opsz'],
  variable: '--font-bricolage',
  preload: false,
})
const mona = Mona_Sans({ subsets: ['latin'], variable: '--font-mona', preload: false })

export const metadata: Metadata = {
  title: 'Kite | Someone is always on the other end',
  description:
    'Kite is a dating app where every match holds $2 from each of you. Reply or say a kind goodbye, and you both get it back.',
}

export const viewport: Viewport = { themeColor: '#c9303a' }

const fonts = [poppins, instrument, bricolage, mona].map((font) => font.variable).join(' ')

const Layout = ({ children }: { children: ReactNode }) => (
  <html lang="en" className={fonts} suppressHydrationWarning>
    <head>
      {/* The paper is a CSS background, which the browser would find late. */}
      <link rel="preload" as="image" href="/clouds/paper.webp" fetchPriority="high" />
      {/* What rises into place starts hidden only when there is a script to bring it in. */}
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
    </head>
    <body>{children}</body>
  </html>
)

export default Layout
