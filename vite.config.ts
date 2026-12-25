import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/processofacil/',
  plugins: [react()],
  build: { rollupOptions: { input: { main: 'index.html', vitallice: 'vitallice/index.html' } } },
})
