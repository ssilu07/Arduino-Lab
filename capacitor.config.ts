import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.royals.arduinolab3d',
  appName: 'ArduinoLab 3D',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#020617',
    allowMixedContent: true,
    // Lets people with low vision pinch-zoom the panels. The 3D canvas handles its own gestures.
    zoomEnabled: true,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#020617',
    },
  },
};

export default config;
