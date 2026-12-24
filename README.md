# TCafe Live app

The Android and iPhone app of [TCafe Live](https://www.tcafelive.com), a Telugu internet radio station. Built with Expo and React Native, with its own live player in Kotlin and Swift.

This is a published copy. Changes are made in the station's own project and copied here, so edits and pull requests here are overwritten.

## Run it on an iPhone

Install these once: Xcode from the App Store, Node 24 from [nodejs.org](https://nodejs.org), [Homebrew](https://brew.sh), and then `/opt/homebrew/bin/brew install cocoapods`. Open Xcode once, and add your Apple ID in its Settings, Apple Accounts.

```sh
export PATH=/opt/homebrew/bin:$PATH
npm install
cd apps/listener
npx expo prebuild --platform ios --no-install
pod install --project-directory=ios
open ios/TCafeLive.xcworkspace
```

In Xcode, choose your name as Team under Signing & Capabilities, choose your iPhone at the top and press Run. `npx expo run:ios` does not work with Xcode 27, which has no Simulator app.

The fonts, Outfit and Plus Jakarta Sans, are under the SIL Open Font License, included in `apps/listener/assets/fonts`. Everything else: all rights reserved, TCafe Live.
