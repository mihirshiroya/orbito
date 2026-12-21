// Android uses SVG for entry artwork. Keep the native Skia renderer on iOS.
module.exports = {
  dependencies: {
    '@shopify/react-native-skia': { platforms: { android: null } },
  },
}
