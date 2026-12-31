import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { apiDevPlugin } from './server/dev-plugin'

export default defineConfig({
  plugins: [react(), apiDevPlugin()],
})
