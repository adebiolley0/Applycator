import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.applycator',
  appName: 'Applycator',
  webDir: 'dist',
  plugins: {
    // Routes fetch() through native HTTP on Android, so job pages can be read without CORS limits.
    CapacitorHttp: { enabled: true },
  },
};

export default config;
