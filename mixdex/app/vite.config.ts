import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': import.meta.dirname,
      'personal-entry': `${import.meta.dirname}/src/personal/${process.env.VITE_PERSONAL ? 'open.tsx' : 'none.ts'}`,
    },
  },
  build: {
    outDir: '..',
    emptyOutDir: false,
  },
});
