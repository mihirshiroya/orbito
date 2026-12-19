# Orbito mobile release preparation

The app is currently a local development client. No signed artifacts have been produced. Run commands in apps/mobile from a full checkout. app.json and app.config.js are authoritative. The android and ios native directories are generated with Expo prebuild and ignored by Git.

## Build targets

| EAS profile | Target | Intended use |
| --- | --- | --- |
| simulator | iOS simulator | Local visual and keyboard checks |
| preview | Android APK or internal iOS distribution | Tester builds with a validated staging API |
| production | Android App Bundle or signed iOS archive | Store and TestFlight preparation after review |

The provisional package and bundle ID is com.mihirshiroya.orbito. Confirm ownership and availability before provisioning. Existing Orbito launcher and splash artwork comes from Frontend/src-tauri/icons. Android removes legacy external storage, microphone, overlay and vibration permissions and disables app backup. Review the final merged manifest and iOS privacy declarations before submission.

## Validation and handoff

1. Follow testing.md and security.md. Verify the API with a separate Neon development branch before any production use. Keep PostgreSQL URLs, signing material and server keys out of mobile.
2. For local validation use npm run bundle and npx expo prebuild --no-install. Check the generated native projects on the appropriate platforms. A native build needs the Android SDK or macOS with Xcode and CocoaPods. JavaScript exports and native project generation alone are insufficient for distribution.
3. After authorization, link the intended EAS project, provision signing credentials and set EXPO_PUBLIC_API_URL per environment. Supply an HTTPS origin without credentials, paths or query strings. EAS builds reject missing origins. Localhost aliases are only supported in development.
4. Build the preview profile first. Verify cold launch and recovery, platform links, text scaling, reminders, background transitions and cross-device data. Test signed releases independently of Expo Go.
5. Before any submission, obtain approved privacy disclosures, support URLs and real screenshots. Confirm data retention and account deletion policies, crash reporting requirements, third-party advisories and OAuth callback ownership. Release binaries and submissions require explicit owner authorization.
