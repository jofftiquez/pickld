# iOS build and release runbook

M4-22. How a Pickld iOS build goes from `main` to TestFlight and the App Store. iOS ships under the existing listing: bundle id `com.teamops.apps.Pickld`, with the widgets (`.widgets`) and the Photos share extension (`.share`) as two more targets. Builds run on a cloud Mac (an Amp macOS Satellite) driven from an orb, or from Xcode on a founder's Mac. EAS is not used.

## Who decides what

| Step                                                                 | Who                         |
| -------------------------------------------------------------------- | --------------------------- |
| Build and upload to TestFlight (Internal group)                      | Agent, once a founder asks  |
| Production deploy that a build needs (`production.md`)               | Agent, with a founder's OK  |
| Beta App Review, an external TestFlight group, App Review, releasing | A founder, or with their OK |
| Availability and pricing in App Store Connect                        | A founder                   |

## One-time setup (founders)

Never paste a key, `.p12` or password into a chat, an issue or the repo.

1. **App Store Connect API key.** App Store Connect → Users and Access → Integrations → Team Keys, role App Manager. Connect it in Amp Settings; the Satellite `signing` step installs it on the Mac. App Manager can upload, but Xcode's cloud signing refuses it, so builds sign by hand with the certificate and profiles below.
2. **One kept Apple Distribution certificate.** Make it once in Xcode (Settings → Accounts → Manage Certificates → + → Apple Distribution), export it as a `.p12` with a password, and store both as the Amp project secrets `APPLE_SIGNING_P12_B64` (base64 of the file) and `APPLE_SIGNING_P12_PASSWORD`. Every build reuses it. Never make a certificate per build: Apple allows only a few, a certificate whose private key is lost still counts, and the next build then fails with 409 "You already have a current Distribution certificate". Don't revoke other team certificates; other apps may use them.
3. **Three App Store profiles**, one per bundle id, named `<bundle id> App Store <year>` (today `… App Store 2027`), each on the kept certificate. developer.apple.com → Profiles → + → App Store Connect. They expire with the certificate.
4. **Production app config** as Amp project secrets: `PICKLD_PROD_SUPABASE_URL` and `PICKLD_PROD_SUPABASE_ANON_KEY` (Supabase → Project Settings → API). The anon key is public by design; the service key never goes near the app.
5. **Xcode version.** `.xcode-version` pins the latest public (GM) Xcode. App Store Connect refuses App Review for a build made with a beta Xcode ("This build is using a beta version of Xcode and can't be submitted"), and the Satellite image's default Xcode can be a beta. Bump the file when Apple ships a new GM Xcode.

## Each build

### 1. Get main ready

- Every feature for the build is merged and `ci` is green.
- **Server first.** If a migration or Edge Function the app calls isn't in production yet, run deploy-production (with a founder's OK) before uploading; otherwise testers hit missing functions. Compare `supabase/migrations` with the last deploy-production run's log ("Applying migration …"). A `web_only` run ships no migrations.
- **Version.** Once a version is on the App Store, the next build gets a new one: bump `version` in `apps/mobile/app.config.ts` (`4.0.3` → `4.0.4`) in a PR titled `M4-22: version X.Y.Z` and merge it on green `ci`. Builds of a version still in review can keep its number.
- **Build number.** App Store Connect's next free number (the app_store_connect tool's `next_build_number`). It counts up across versions and is the same on all three targets.

### 2. Build on the cloud Mac

1. Start a Satellite (`mac_sidecar start`, image with the pinned Xcode) mirroring `apps`, `patches`, the root `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `scripts`, `assets` and `.xcode-version`. Then `mac_sidecar signing`; a founder approves installing the key. It should list two "Apple Distribution" identities. If the Mac reports "not running" right after starting, start it again.
2. Write `apps/mobile/.env.production.local` (git-ignored) with `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` and `EXPO_PUBLIC_APP_ENV=production`. The Mac mirror skips git-ignored files, so create it in the orb under a tracked-looking name, let a `mac_shell` call mirror it, rename it on the Mac, and only then delete the orb copy. Deleting it in the same step as the mirror loses it.
3. Download the three profiles into `~/Library/MobileDevice/Provisioning Profiles` with the App Store Connect API (`GET /v1/profiles?filter[profileType]=IOS_APP_STORE&filter[profileState]=ACTIVE`, keep those named `… App Store <year>`, write each `profileContent` as `<uuid>.mobileprovision`).
4. Build:

   ```sh
   export DEVELOPER_DIR=/Applications/Xcode_$(cat .xcode-version).app/Contents/Developer
   pnpm install --frozen-lockfile
   cd apps/mobile && CI=1 npx expo prebuild --platform ios --clean && cd ios
   ```

5. Switch the three targets' Release configuration to manual signing and set the build number with CocoaPods' `xcodeproj` gem (`GEM_HOME=/opt/homebrew/Cellar/cocoapods/<version>/libexec /opt/homebrew/opt/ruby/bin/ruby sign.rb`):

   ```ruby
   require "xcodeproj"
   p = Xcodeproj::Project.open("Pickld.xcodeproj")
   p.targets.each do |t|
     b = t.build_configurations.find { |c| c.name == "Release" }.build_settings
     b["CODE_SIGN_STYLE"] = "Manual"; b["DEVELOPMENT_TEAM"] = "<team id>"
     b["CODE_SIGN_IDENTITY"] = b["CODE_SIGN_IDENTITY[sdk=iphoneos*]"] = "Apple Distribution"
     b["PROVISIONING_PROFILE_SPECIFIER"] = "#{b["PRODUCT_BUNDLE_IDENTIFIER"]} App Store 2027"
     b["CURRENT_PROJECT_VERSION"] = "<build number>"
   end
   p.save
   ```

   The app's `Pickld/Info.plist` hard-codes `CFBundleVersion`, so also run `/usr/libexec/PlistBuddy -c 'Set CFBundleVersion <build number>' Pickld/Info.plist`.

6. Archive in the background, because the connection to the Mac can drop during a 10-minute build, then poll `pgrep -x xcodebuild` and grep the log for `ARCHIVE SUCCEEDED`:

   ```sh
   nohup xcodebuild -workspace Pickld.xcworkspace -scheme Pickld -configuration Release \
     -destination 'generic/platform=iOS' -archivePath /tmp/Pickld.xcarchive archive \
     CURRENT_PROJECT_VERSION=<build number> OTHER_CODE_SIGN_FLAGS="--keychain $AMP_SIGNING_KEYCHAIN" \
     > /tmp/archive.log 2>&1 &
   ```

### 3. Check the archive before uploading

In `Products/Applications/Pickld.app`:

- `Info.plist`: `DTXcodeBuild` is the GM build of the pinned Xcode (27.2 = `27B52`), `CFBundleShortVersionString` is the new version, and `CFBundleVersion` is the build number. The two `.appex` files under `PlugIns/` carry the same version and build number. If a target is missing, the build is wrong.
- `main.jsbundle` contains the production project ref and no local backend (`:55421`). A `127.0.0.1` dev-gallery asset string is expected.
- `EXConstants.bundle/app.config` has the Expo project id (push tokens need it).
- `codesign -dvv` shows `Authority=Apple Distribution` on the app and both extensions. The app's entitlements have `aps-environment` = `production`, and the app and both extensions share the app group `group.com.teamops.apps.Pickld` (widgets read their data through it). `codesign --verify --deep --strict` passes.
- `origin/main` hasn't moved since you built; if it has, say what's missing or rebuild.

### 4. Upload

`xcodebuild -exportArchive` with the App Store Connect key flags (`-authenticationKeyPath "$ASC_KEY_PATH" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID"`) and an export options plist: `method` app-store-connect, `destination` upload, `signingStyle` manual, `signingCertificate` Apple Distribution, `manageAppVersionAndBuildNumber` false, and `provisioningProfiles` mapping each bundle id to its profile name. "Upload Symbols Failed" warnings for missing dSYMs are expected.

Then delete the archive, the export, the env file and the profiles from the Mac and stop it. Apple allows about 20 uploads per app a day, so never upload in a loop.

### 5. TestFlight

- Processing takes 15 to 30 minutes. `find_build` can lag behind `list_builds`, so check both.
- Export compliance is answered by the app (no non-exempt encryption). The Internal group gets every build by itself.
- Set What to Test: what's new since the last build, what to try, and `support@pickld.me` for feedback.
- Nothing goes to Beta App Review or an external group without a founder.

## Release to the App Store (founders)

1. App Store Connect → Pickld → **+ Version** → the new version. Attach the build, fill in What's New (only what users can see; follow the copy rules in `AGENTS.md`), Save, **Add for Review**.
2. Swapping a newer build into a version that's already in review means Remove from Review, which puts the app back at the end of the queue.
3. With manual release, an approved version waits as Pending Developer Release until someone presses **Release This Version**.

## On a founder's Mac (no TestFlight)

For a Release build straight onto a cable-connected iPhone with Developer Mode on:

```sh
git checkout main && git pull --ff-only origin main
pnpm install
cd apps/mobile && CI=1 npx expo prebuild --platform ios --clean && open ios/Pickld.xcworkspace
```

Then in Xcode: Product → Scheme → Edit Scheme → Run → Build Configuration **Release**; for each of the three targets, Signing & Capabilities → Automatically manage signing → the team; choose the iPhone and press Run. Release reads `.env.production.local` first, then `.env.local`, `.env.production` and `.env`, so `.env.production.local` needs all three production values or the app falls back to the local backend. Debug reads only `.env.local` and `.env`.

Settings shows `4.0.x-dev.N`, where N is the checkout's commit count (`git rev-list --count HEAD`): a lower N than `main` means the checkout wasn't pulled. Prebuild again only when native config changes (`app.config.ts`, native dependencies, `patches/`, `targets/`); prebuild resets the scheme and signing settings.

## Check

- App Store Connect → TestFlight shows the build as Ready to Test with What to Test filled in.
- Install from TestFlight, open Settings and check the version, then sign in and open a moment, your jar and a friend's profile.
