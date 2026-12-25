import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/manrope'
import '@fontsource-variable/lora'
import App from './app/App'
import './styles/tokens.css'

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(async () => {
      const registration = await navigator.serviceWorker.ready
      const assets = Array.from(document.querySelectorAll('script[src], link[rel="stylesheet"], link[rel="manifest"], link[rel="apple-touch-icon"]'))
        .map((element) => element instanceof HTMLScriptElement ? element.src : (element as HTMLLinkElement).href)
        .filter((url) => new URL(url, window.location.href).origin === window.location.origin)
      registration.active?.postMessage({ type: 'PRECACHE_STATIC_ASSETS', urls: assets })
    }).catch((error: unknown) => {
      console.error('No se pudo preparar el modo sin conexión.', error)
    })
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
