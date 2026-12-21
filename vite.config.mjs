import {defineConfig} from 'vite'
export default defineConfig({
 base:'./',publicDir:false,
 build:{target:'es2022',emptyOutDir:true,chunkSizeWarningLimit:2000,
  rollupOptions:{input:'frontend/main.tsx',output:{entryFileNames:'assets/main.js',assetFileNames:'assets/[name]-[hash][extname]'}}
 }
})
