// Fail closed for EAS. Unconfigured local JS exports remain useful for CI.
module.exports = ({config}) => {
  if (process.env.EAS_BUILD === 'true') {
    const api = new URL(process.env.EXPO_PUBLIC_API_URL || 'about:blank')
    if (api.protocol !== 'https:' || api.username || api.password || api.pathname !== '/' || api.search || api.hash) {
      throw new Error('Configure EXPO_PUBLIC_API_URL with the HTTPS Orbito API origin before building.')
    }
  }
  const ios = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
  if (ios) {
    if (!/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(ios)) throw new Error('Invalid Google iOS client ID')
    const iosUrlScheme = ios.split('.').reverse().join('.')
    return {...config, plugins: [...config.plugins, ['@react-native-google-signin/google-signin', {iosUrlScheme}]]}
  }
  return config
}
