import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // npm package publishes a broken ESM entry (src files missing from package)
      // force Vite to use the pre-built CJS dist instead
      webgazer: path.resolve('./node_modules/webgazer/dist/webgazer.commonjs2.js'),
    },
  },
})
