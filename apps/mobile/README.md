# Orbito for Android and iOS

Work from apps/mobile with Node 24 and npm 11. Run npm ci, npm run check and npm start. Use npm run bundle to verify both native JavaScript targets without signing. A bundle is not an installable binary.

## Stack decision

Expo SDK 55 pins React Native 0.83 and React 19.2 independently of Frontend. Expo Router uses native stacks and safe areas. TypeScript strict mode covers application code. Use StyleSheet with Orbito tokens and react-native-svg for the existing brand mark. The first screen is a launch surface only.

Add libraries when their existing Orbito features migrate. Use SecureStore for rotating tokens, TanStack Query for remote state and Gesture Handler and Reanimated for gesture controls. Defer SQLite, notifications and EAS signing until their respective validations. No WebView, database drivers or server keys belong in the native client.
