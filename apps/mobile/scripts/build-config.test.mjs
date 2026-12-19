import test from 'node:test'
import assert from 'node:assert/strict'
import config from '../app.config.js'
import app from '../app.json' with {type:'json'}
import eas from '../eas.json' with {type:'json'}
import {readFileSync} from 'node:fs'

test('internal and store profiles and Orbito brand',()=>{
 assert.equal(app.expo.android.package,app.expo.ios.bundleIdentifier)
 assert.equal(eas.build.preview.android.buildType,'apk')
 assert.equal(eas.build.production.android.buildType,'app-bundle')
 assert.equal(eas.build.simulator.ios.simulator,true)
 assert.deepEqual(readFileSync(app.expo.icon),readFileSync('../../Frontend/src-tauri/icons/ios/AppIcon-512@2x.png'))
})
test('EAS refuses missing, unsafe or credential-bearing API configuration',()=>{
 process.env.EAS_BUILD='true'
 for(const value of ['','http://example.org','https://user:pwd@example.org','https://example.org/api']){
  process.env.EXPO_PUBLIC_API_URL=value
  assert.throws(()=>config({config:app.expo}))
 }
 process.env.EXPO_PUBLIC_API_URL='https://example.org'
 assert.equal(config({config:app.expo}),app.expo)
})
