import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.applycator',
  appName: 'Applycator',
  webDir: 'dist',
  // The paper colour, so nothing flashes white while the web view starts.
  backgroundColor: '#f5f1e8',
  ios: {
    // The page handles the notch and home indicator itself (env(safe-area-inset-*)).
    contentInset: 'never',
  },
  plugins: {
    // Routes fetch() through native HTTP, so job pages can be read without CORS limits.
    CapacitorHttp: { enabled: true },
    // iOS: shrink the web view when the keyboard opens, so bars pinned to the bottom stay visible (Android does this by itself).
    Keyboard: { resize: 'native', resizeOnFullScreen: true },
  },
};

export default config;
