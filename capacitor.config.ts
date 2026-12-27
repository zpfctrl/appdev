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
      backgroundColor: '#F6F8FC',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#F6F8FC',
      style: 'DARK',
    },
  },
};

export default config;
