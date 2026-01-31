import 'leaflet/dist/leaflet.css'
import '../styles/globals.css'
import { TranslationProvider } from '../context/TranslationContext'
import { SessionProvider } from 'next-auth/react'
import { useEffect } from 'react'

export default function MyApp({ Component, pageProps }) {
  // Suppress runtime errors originating from browser extensions (for dev only).
  // Some extensions (MetaMask etc.) inject scripts that can throw in-page errors
  // which cause the Next.js overlay to appear. We filter those so they don't
  // interrupt development. This does not hide genuine app errors (they'll still
  // appear), but will ignore errors whose source filename starts with
  // "chrome-extension://".
  useEffect(() => {
    function onError(e) {
      try {
        const filename = e?.filename || (e?.error && e.error?.stack && String(e.error.stack).split('\n')[0])
        if (filename && String(filename).startsWith('chrome-extension://')) {
          // prevent the browser/Next overlay from showing this extension error
          if (typeof e.preventDefault === 'function') e.preventDefault()
          console.warn('Suppressed extension error:', filename, e?.message || '')
          return true
        }
      } catch (err) {
        // ignore
      }
      return false
    }

    function onRejection(ev) {
      try {
        const reason = ev?.reason
        const stack = reason?.stack || String(reason || '')
        if (stack && stack.indexOf('chrome-extension://') !== -1) {
          if (typeof ev.preventDefault === 'function') ev.preventDefault()
          console.warn('Suppressed extension rejection:', stack.split('\n')[0])
          return true
        }
      } catch (err) {
        // ignore
      }
      return false
    }

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])

  return (
    <SessionProvider session={pageProps.session}>
      <TranslationProvider>
        <Component {...pageProps} />
      </TranslationProvider>
    </SessionProvider>
  )
}
