import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const ALLOWED_HOSTS = [
  '.emergentcf.cloud',
  '.emergentagent.com',
  'localhost',
];

export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist' },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: ALLOWED_HOSTS,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: ALLOWED_HOSTS,
  },
});
