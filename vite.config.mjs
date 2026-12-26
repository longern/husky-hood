import {defineConfig} from 'vite'
import {catalog, page, livePage} from './scripts/page.mjs'

// The published pages are generated. Serve the source entry in development
// at both Pages paths without copying the binary assets or modifying docs/.
export default defineConfig(({mode})=>({
  base: './',
  publicDir: false,
  server: {port: 5173, host: '127.0.0.1'},
  plugins: [{
    name: 'hood-pages',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0]
        const live = ['/live/', '/live/index.html'].includes(path)
        if (!live && !['/', '/index.html', '/docs/', '/docs/index.html'].includes(path)) return next()
        try {
          const assets = await catalog(true)
          assets.motion = {url: '/src/motion/player.ts'}
          assets.studio = {url: '/src/motion/studio.ts'}
          const html = live ? await livePage(assets) : await page(assets, {app: '/src/main.tsx', css: '/src/viewer.css', base: !path.startsWith('/docs/')})
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(await server.transformIndexHtml(path, html))
        } catch (error) { next(error) }
      })
    }
  }],
  worker: {
    format: 'es',
    rolldownOptions: {output: {entryFileNames: 'chunks/[name]-[hash].js'}}
  },
  build: {
    target: 'es2022',
    write: false,
    modulePreload: false,
    // Each entry runs as a native ES module, including inside workers.
    // Avoid a DOM-based preload helper shared with the landing page.
    lib: {
      entry: {...(mode==='player' ? {} : {app: 'src/main.tsx'}), mocap: 'src/motion/player.ts', studio: 'src/motion/studio.ts'},
      formats: ['es']
    },
    rolldownOptions: {
      preserveEntrySignatures: 'strict',
      output: {
        minify: true,
        entryFileNames: '[name].js',
        chunkFileNames(chunk) {
          if (chunk.moduleIds.some(id => id.endsWith('/three.webgpu.js'))) return 'chunks/three-[hash].js'
          if (chunk.moduleIds.some(id => id.endsWith('/three.core.js'))) return 'chunks/core-[hash].js'
          return 'chunks/[name]-[hash].js'
        }
      }
    }
  }
}))
