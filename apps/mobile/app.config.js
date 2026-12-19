// Fail closed for EAS. Unconfigured local JS exports remain useful for CI.
module.exports = ({config}) => {
  if (process.env.EAS_BUILD === 'true') {
    const api = new URL(process.env.EXPO_PUBLIC_API_URL || 'about:blank')
    if (api.protocol !== 'https:' || api.username || api.password || api.pathname !== '/' || api.search || api.hash) {
      throw new Error('Configure EXPO_PUBLIC_API_URL with the HTTPS Orbito API origin before building.')
    }
  }
  return config
}
