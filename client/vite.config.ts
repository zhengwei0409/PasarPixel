import { defineConfig, searchForWorkspaceRoot, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

const rechartsEsToolkitEsm = {
  name: 'recharts-es-toolkit-esm',
  enforce: 'pre',
  transform(code, id) {
    if (!id.replace(/\\/g, '/').includes('/recharts/')) return

    // Use the ESM compat exports to avoid the CommonJS initialization crash.
    // https://github.com/recharts/recharts/issues/7376
    const updated = code.replace(
      /import\s+([\w$]+)\s+from\s+(['"])es-toolkit\/compat\/([\w$]+)\2\s*;?/g,
      (_, localName, _quote, exportName) =>
        `import { ${exportName} as ${localName} } from 'es-toolkit/compat';`,
    )
    if (updated !== code) return { code: updated, map: null }
  },
} satisfies Plugin

// https://vite.dev/config/
export default defineConfig({
  plugins: [rechartsEsToolkitEsm, react(), tailwindcss()],
  optimizeDeps: {
    rolldownOptions: {
      plugins: [rechartsEsToolkitEsm],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: true,
    fs: {
      allow: [searchForWorkspaceRoot(process.cwd()), path.resolve(__dirname, '../shared')],
    },
    watch: {
      usePolling: true,
      interval: 100,
    },
  },
})
