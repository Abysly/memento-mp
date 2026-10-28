import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectDirectory = dirname(fileURLToPath(import.meta.url))
const certificatePath = resolve(projectDirectory, 'certs', 'memento-dev.pfx')
const certificatePassword = 'memento-dev'

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  if (command === 'serve' && !existsSync(certificatePath)) {
    throw new Error('Run setup_https.ps1 from the Memento project folder before starting the development server.')
  }

  return {
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    https: existsSync(certificatePath)
      ? { pfx: readFileSync(certificatePath), passphrase: certificatePassword }
      : undefined,
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/static': 'http://127.0.0.1:8000',
    },
  },
  }
})
