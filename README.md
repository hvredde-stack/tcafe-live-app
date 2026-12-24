# TCafe Live app

The Android and iPhone app of [TCafe Live](https://www.tcafelive.com), a Telugu internet radio station. Built with Expo and React Native, with its own live player in Kotlin and Swift.

This is a published copy. Changes are made in the station's own project and copied here, so edits and pull requests here are overwritten.

## Run it on an iPhone

You need a Mac with Xcode, Node 24 and [CocoaPods](https://cocoapods.org) (`brew install node@24 cocoapods`).

```sh
npm install
cd apps/listener
npx expo prebuild --platform ios
open ios/*.xcworkspace
```

In Xcode, choose your name as Team under Signing & Capabilities, choose your iPhone at the top and press Run.

The fonts, Outfit and Plus Jakarta Sans, are under the SIL Open Font License, included in `apps/listener/assets/fonts`. Everything else: all rights reserved, TCafe Live.
