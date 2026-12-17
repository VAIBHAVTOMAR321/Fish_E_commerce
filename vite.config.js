import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/fisheriesecommerce/',
  plugins: [react()],
  server: {
    proxy: {
      '/fisheriesecommerce/fisheriesecommerce_bakend/api': {
        target: 'https://mahadevaaya.com',
        changeOrigin: true,
        secure: true,
        configure(proxy) {
          proxy.on('proxyRes', (proxyResponse, request, response) => {
            const cookies = proxyResponse.headers['set-cookie'];
            if (Array.isArray(cookies)) {
              const localCookies = cookies.map((cookie) =>
                cookie.replace(/;\s*Secure(?=;|$)/i, ''),
              );
              delete proxyResponse.headers['set-cookie'];
              response.setHeader('Set-Cookie', localCookies);
            }
          });
        },
      },
    },
  },
})
