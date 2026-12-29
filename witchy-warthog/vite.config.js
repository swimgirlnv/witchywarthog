import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import envCompatible from 'vite-plugin-env-compatible'

const buildId = String(Date.now())

// Lets an open page find out that a newer version is live. See src/services/newVersion.ts.
const versionFile = {
  name: 'version-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: buildId }) })
  },
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), envCompatible(), versionFile],
  define: { __BUILD_ID__: JSON.stringify(buildId) },
})
