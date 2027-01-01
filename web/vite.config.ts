import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Root URL cocok untuk repository username.github.io (GitHub Pages user site).
export default defineConfig({ plugins: [react()], base: '/' });
