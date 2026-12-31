/* eslint-disable @typescript-eslint/no-require-imports */
// What the generated iPhone project needs to build and start with Xcode 27.
// Expo has the scene built in from SDK 58, so check then what can go.
//
// CarPlay: once Apple has given the developer account the CarPlay audio
// entitlement, run the prebuild with CARPLAY=1. Without it Xcode cannot sign an
// app that asks for CarPlay, so it is off otherwise.
const { readdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const {
  withAppDelegate,
  withDangerousMod,
  withEntitlementsPlist,
  withInfoPlist,
  withPodfile,
  withXcodeProject,
} = require("expo/config-plugins");

const change = (text, from, to, what) => {
  const next = text.replace(from, to);
  if (next === text) throw new Error(`iphone.cjs: did not find ${what}`);
  return next;
};

// An app built with the iOS 27 SDK is closed at launch unless a scene owns its
// window. When iOS drops the scene of a long playing app and makes a new one,
// the running screen moves to it.
const scene = `
// The scene, from plugins/iphone.cjs
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let scene = scene as? UIWindowScene,
      let app = UIApplication.shared.delegate as? AppDelegate
    else { return }
    if let running = app.window {
      window = running
      running.windowScene = scene
      running.makeKeyAndVisible()
      return
    }
    let window = UIWindow(windowScene: scene)
    self.window = window
    app.start(in: window)
  }
}

extension AppDelegate {
  func start(in window: UIWindow) {
    self.window = window
    reactNativeFactory?.startReactNative(
      withModuleName: "main", in: window, launchOptions: nil)
  }

  /// CarPlayScene opened the app; the phone's scene takes this window later.
  @objc func startWithoutScreen() {
    if window == nil { start(in: UIWindow(frame: UIScreen.main.bounds)) }
  }
}
`;

// The button on the ringing alarm. iOS finds it only in the app's own target;
// modules/live-audio/ios/WakeUp.swift asks for it by its name.
const listenButton = `
// The alarm's button, from plugins/iphone.cjs
@available(iOS 17.0, *)
struct ListenToRadio: LiveActivityIntent {
  static let title: LocalizedStringResource = "Listen to TCafe Live"
  static let openAppWhenRun = true
  static let isDiscoverable = false

  func perform() async throws -> some IntentResult {
    await WakeUp.listen()
    return .result()
  }
}

@objc(TCafeListenButton)
class TCafeListenButton: NSObject, ListenButton {
  func intent() -> Any {
    if #available(iOS 17.0, *) { return ListenToRadio() }
    return NSNull()
  }
}
`;

const carPlay = process.env.CARPLAY === "1";

const withScene = (config) =>
  withInfoPlist(
    withAppDelegate(config, (config) => {
      const file = config.modResults;
      if (file.contents.includes("class SceneDelegate")) return config;
      file.contents =
        change(
          file.contents,
          /#if os\(iOS\) \|\| os\(tvOS\)\r?\n\s*window = UIWindow[\s\S]*?#endif\r?\n/,
          "",
          "the window in AppDelegate.swift",
        ) +
        scene +
        listenButton;
      file.contents =
        "import AppIntents\ninternal import LiveAudio\n" + file.contents;
      return config;
    }),
    (config) => {
      config.modResults.UIApplicationSceneManifest = {
        UIApplicationSupportsMultipleScenes: carPlay,
        UISceneConfigurations: {
          UIWindowSceneSessionRoleApplication: [
            {
              UISceneConfigurationName: "Default Configuration",
              UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate",
            },
          ],
          ...(carPlay && {
            CPTemplateApplicationSceneSessionRoleApplication: [
              {
                UISceneClassName: "CPTemplateApplicationScene",
                UISceneConfigurationName: "CarPlay",
                UISceneDelegateClassName: "CarPlayScene",
              },
            ],
          }),
        },
      };
      return config;
    },
  );

const withCarPlay = (config) =>
  withEntitlementsPlist(config, (config) => {
    const key = "com.apple.developer.carplay-audio";
    if (carPlay) config.modResults[key] = true;
    else delete config.modResults[key];
    return config;
  });

// Packages may ask for an iOS that Xcode no longer builds for, and their
// resource bundles for a signing team of their own.
const pods = `
    # The packages, from plugins/iphone.cjs
    installer.pods_project.targets.each do |target|
      bundle = target.respond_to?(:product_type) &&
        target.product_type == 'com.apple.product-type.bundle'
      target.build_configurations.each do |config|
        wanted = config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if wanted && wanted.to_f < 15.1
          config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.1'
        end
        config.build_settings['CODE_SIGNING_ALLOWED'] = 'NO' if bundle
      end
    end
`;

const withPods = (config) =>
  withPodfile(config, (config) => {
    const file = config.modResults;
    if (file.contents.includes("from plugins/iphone.cjs")) return config;
    file.contents = change(
      file.contents,
      /(react_native_post_install\([\s\S]*?\n {4}\)\r?\n)/,
      (found) => found + pods,
      "react_native_post_install in the Podfile",
    );
    return config;
  });

// The Run button makes the finished app, which works without the Mac.
const withRelease = (config) =>
  withDangerousMod(config, [
    "ios",
    (config) => {
      const ios = config.modRequest.platformProjectRoot;
      const project = readdirSync(ios).find(
        (name) => name.endsWith(".xcodeproj") && name !== "Pods.xcodeproj",
      );
      const folder = join(ios, project, "xcshareddata/xcschemes");
      for (const name of readdirSync(folder)) {
        const path = join(folder, name);
        writeFileSync(
          path,
          readFileSync(path, "utf8").replace(
            /(<LaunchAction\s+buildConfiguration = ")Debug"/,
            '$1Release"',
          ),
        );
      }
      return config;
    },
  ]);

// For TestFlight, GitHub's Mac signs with a profile made beforehand. Only the
// app itself: the packages cannot have one.
const { APPLE_TEAM, APPLE_PROFILE, BUILD_NUMBER } = process.env;
function sign(project) {
  const all = Object.values(project.pbxXCBuildConfigurationSection());
  for (const { buildSettings } of all) {
    if (!buildSettings?.PRODUCT_BUNDLE_IDENTIFIER) continue;
    Object.assign(buildSettings, {
      CODE_SIGN_STYLE: "Manual",
      DEVELOPMENT_TEAM: APPLE_TEAM,
      PROVISIONING_PROFILE_SPECIFIER: `"${APPLE_PROFILE}"`,
      CODE_SIGN_IDENTITY: '"Apple Distribution"',
      '"CODE_SIGN_IDENTITY[sdk=iphoneos*]"': '"Apple Distribution"',
    });
  }
}

const withSignature = (config) => {
  if (BUILD_NUMBER) config.ios.buildNumber = BUILD_NUMBER;
  if (!APPLE_TEAM || !APPLE_PROFILE) return config;
  return withXcodeProject(config, (config) => {
    sign(config.modResults);
    return config;
  });
};

module.exports = (config) =>
  withSignature(withRelease(withPods(withCarPlay(withScene(config)))));
module.exports.sign = sign;
