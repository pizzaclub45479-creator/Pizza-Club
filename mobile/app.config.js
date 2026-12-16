export default {
  expo: {
    owner: 'hfz_khan01',
    name: 'Pizza Club',
    slug: 'pizza-club-monitor',
    version: '1.0.0',
    userInterfaceStyle: 'light',
    backgroundColor: '#F3F5F7',
    android: {
      package: 'com.pizzaclub.fastfood.monitor'
    },
      plugins: [['expo-build-properties', { android: { kotlinVersion: '1.9.25' } }]],
    ios: {
      bundleIdentifier: 'com.pizzaclub.fastfood.monitor'
    },
    extra: {
      apiUrl: process.env.EXPO_PUBLIC_API_URL || 'https://bkr-fastfood-backend-6snv.onrender.com/api',
      eas: {
        projectId: '22a6bc1d-04a2-477d-900f-e5871abad1dd'
      }
    }
  }
};