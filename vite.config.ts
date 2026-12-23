import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { sharePlugin } from './server/sharePlugin.ts'

// Two ways to run:
//   npm run dev     → http://localhost:5178 on this PC
//   npm run tablet  → https://<this PC's Wi-Fi address>:5443 for tablets on the
//                     same Wi-Fi (camera needs HTTPS off localhost). The phone
//                     save pages from the QR code stay on plain http :5179 so
//                     phones don't hit a certificate warning.
//   npm run booth   → http://localhost:5178 on this laptop (webcam works on
//                     localhost, no certificate warning) plus a public
//                     Cloudflare quick tunnel for the QR save pages, so phones
//                     can save from any network.
//   npm run build:pages → static build for GitHub Pages (no share server;
//                     VITE_STATIC=1 swaps QR saving for on-device saving).
export default defineConfig(({ mode }) => {
  const isBooth = mode === 'booth'
  const isTablet = mode === 'tablet'
  const savePort = Number(process.env.SAVE_PORT) || 5179
  return {
    base: process.env.PAGES_BASE ?? '/',
    plugins: [
      react(),
      ...(isTablet ? [basicSsl({ name: 'pixel-merry-camera' })] : []),
      sharePlugin(isTablet || isBooth ? { savePort, tunnel: isBooth } : {}),
    ],
    server: { host: true, port: 5178, strictPort: true },
    preview: isBooth
      ? { host: 'localhost', port: 5178, strictPort: true, open: true }
      : { host: true, port: isTablet ? 5443 : 5178, strictPort: true },
  }
})
