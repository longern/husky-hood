import {defineConfig} from 'vite'
import {catalog, page} from './scripts/page.mjs'

// The published pages are generated. Serve the source entry in development
// at both Pages paths without copying the binary assets or modifying docs/.
export default defineConfig({
  base: './',
  publicDir: false,
  server: {port: 5173, host: '127.0.0.1'},
  plugins: [{
    name: 'hood-pages',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0]
        if (!['/', '/index.html', '/docs/', '/docs/index.html'].includes(path)) return next()
        try {
          const assets = await catalog(true)
          assets.motion = {url: '/src/motion/player.ts'}
          const html = await page(assets, {app: '/src/main.tsx', css: '/src/viewer.css', base: !path.startsWith('/docs/')})
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(await server.transformIndexHtml(path, html))
        } catch (error) { next(error) }
      })
    }
  }],
  build: {
    target: 'es2022',
    write: false,
    modulePreload: false,
    rolldownOptions: {
      input: {app: 'src/main.tsx', mocap: 'src/motion/player.ts'},
      preserveEntrySignatures: 'strict',
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: chunk => chunk.moduleIds.some(id => id.includes('/three/build/'))
          ? 'chunks/three-[hash].js' : 'chunks/[name]-[hash].js'
      }
    }
  }
})
