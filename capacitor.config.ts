import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.couple.littlespace',
  appName: '拾光小窝',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#FAF8F5',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#FAF8F5',
      style: 'DARK',
    },
  },
};

export default config;
