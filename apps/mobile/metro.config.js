const { getDefaultConfig } = require('expo/metro-config')
const path = require('node:path')
const config = getDefaultConfig(__dirname)
config.watchFolders.push(path.resolve(__dirname, '../../Frontend/src/pages/preferences'))
config.watchFolders.push(path.resolve(__dirname, '../../Frontend/src/components/Ui'))
config.watchFolders.push(path.resolve(__dirname, '../../packages/notes'))
config.watchFolders.push(path.resolve(__dirname, '../../packages/timer'))
module.exports = config
