import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import obfuscator from 'vite-plugin-javascript-obfuscator'

// Plugin customizado e leve do Vite para remover atributos data-testid em builds de produção
function removerTestIds() {
  return {
    name: 'remover-test-ids',
    transform(src: string, id: string) {
      if (id.includes('/src/') && (id.endsWith('.tsx') || id.endsWith('.ts') || id.endsWith('.jsx') || id.endsWith('.js'))) {
        return {
          code: src.replace(/data-testid\s*=\s*(?:{[^}]+}|"[^"]*"|'[^']*')/g, ''),
          map: null
        }
      }
      return null
    }
  }
}

export default defineConfig(({ command, mode }) => {
  const isProd = mode === 'production' || command === 'build'

  return {
    plugins: [
      react(),
      isProd && removerTestIds(),
      isProd && obfuscator({
        options: {
          compact: true,
          controlFlowFlattening: true,
          controlFlowFlatteningThreshold: 0.75,
          numbersToExpressions: true,
          simplify: true,
          stringArray: true,
          stringArrayThreshold: 0.75,
          stringArrayEncoding: ['base64'],
          splitStrings: true,
          splitStringsChunkLength: 10
        }
      })
    ].filter(Boolean),
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    base: './',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      assetsDir: '.', // Coloca tudo na mesma pasta para evitar erros de caminho
      rollupOptions: {
        output: {
          manualChunks: undefined,
          entryFileNames: `assets/[name].js`,
          chunkFileNames: `assets/[name].js`,
          assetFileNames: `assets/[name].[ext]`
        },
      },
    },
    server: {
      port: 5173,
    },
  }
})
