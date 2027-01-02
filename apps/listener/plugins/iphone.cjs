/* eslint-disable @typescript-eslint/no-require-imports */
// What the generated iPhone project needs to build and start with Xcode 27.
// Expo has the scene built in from SDK 58, so check then what can go.
//
// CarPlay: once Apple has given the developer account the CarPlay audio
// entitlement, run the prebuild with CARPLAY=1. Without it Xcode cannot sign an
// app that asks for CarPlay, so it is off otherwise. The same goes for PUSH=1 and
// the station's notifications, which a free Apple account cannot have.
//
// The home screen widget is an app of its own inside the app; it is made from
// widget/ in withWidget below.
const {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} = require("node:fs");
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
    listen(connectionOptions.urlContexts)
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

  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    listen(contexts)
  }

  /// The widget was pressed, before iOS 17: it opens live-radio://listen.
  private func listen(_ contexts: Set<UIOpenURLContext>) {
    if contexts.contains(where: { $0.url.host == "listen" }) { WakeUp.listen() }
  }
}

extension AppDelegate {
  func start(in window: UIWindow) {
    self.window = window
    reactNativeFactory?.startReactNative(
      withModuleName: "main", in: window, launchOptions: nil)
  }

  /// CarPlayScene or the widget's button opened the app; the phone's scene takes this window later.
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

// The widget's button. iOS runs it in the app, which may be closed: so it stands
// here, and widget/TCafeWidget.swift only names it. Both must have this name.
const widgetButton = `
// The widget's button, from plugins/iphone.cjs
@available(iOS 17.0, *)
struct PressRadio: AudioPlaybackIntent {
  static let title: LocalizedStringResource = "Play or pause TCafe Live"
  static let isDiscoverable = false

  @MainActor
  func perform() async throws -> some IntentResult {
    let app = UIApplication.shared.delegate as? AppDelegate
    await RadioButton.press { app?.startWithoutScreen() }
    return .result()
  }
}
`;

const carPlay = process.env.CARPLAY === "1";
const push = process.env.PUSH === "1";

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
        listenButton +
        widgetButton;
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

/** What Apple has to allow before it signs the app. */
const withAllowed = (config) =>
  withEntitlementsPlist(config, (config) => {
    const allow = (key, value) => {
      if (value) config.modResults[key] = value;
      else delete config.modResults[key];
    };
    allow("com.apple.developer.carplay-audio", carPlay);
    // The station sends through Apple's production service only.
    allow("aps-environment", push && "production");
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

const { APPLE_TEAM, APPLE_PROFILE, APPLE_WIDGET_PROFILE, BUILD_NUMBER } =
  process.env;

const WIDGET = "TCafeWidget";
const pictures = ["chai", "scene_small", "scene_wide"].map(
  (name) => `live_audio_${name}.webp`,
);
const widgetPlist = ({ version }) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleDevelopmentRegion</key><string>en</string>
  <key>CFBundleDisplayName</key><string>TCafe Live</string>
  <key>CFBundleExecutable</key><string>$(EXECUTABLE_NAME)</string>
  <key>CFBundleIdentifier</key><string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleName</key><string>$(PRODUCT_NAME)</string>
  <key>CFBundlePackageType</key><string>$(PRODUCT_BUNDLE_PACKAGE_TYPE)</string>
  <key>CFBundleShortVersionString</key><string>${version}</string>
  <key>CFBundleVersion</key><string>${BUILD_NUMBER ?? "1"}</string>
  <key>NSExtension</key><dict>
    <key>NSExtensionPointIdentifier</key><string>com.apple.widgetkit-extension</string>
  </dict>
</dict></plist>
`;

/** Adds the widget's own target, with its code and pictures. */
function addWidget(project, bundle) {
  if (project.pbxTargetByName(WIDGET)) return;
  const { objects } = project.hash.project;
  // Without these two, xcode leaves out that the app waits for the widget.
  objects.PBXTargetDependency ??= {};
  objects.PBXContainerItemProxy ??= {};
  const code = [`${WIDGET}.swift`];
  const group = project.addPbxGroup([...code, ...pictures], WIDGET, WIDGET);
  const { mainGroup } = project.getFirstProject().firstProject;
  project.addToPbxGroup(group.uuid, mainGroup);
  const { uuid, pbxNativeTarget } = project.addTarget(
    ...[WIDGET, "app_extension", WIDGET, `${bundle}.widget`],
  );
  project.addBuildPhase(code, "PBXSourcesBuildPhase", "Sources", uuid);
  project.addBuildPhase(pictures, "PBXResourcesBuildPhase", "Resources", uuid);
  const list =
    objects.XCConfigurationList[pbxNativeTarget.buildConfigurationList];
  for (const { value } of list.buildConfigurations)
    Object.assign(objects.XCBuildConfiguration[value].buildSettings, {
      APPLICATION_EXTENSION_API_ONLY: "YES",
      CODE_SIGN_STYLE: "Automatic",
      IPHONEOS_DEPLOYMENT_TARGET: "16.0",
      SWIFT_VERSION: "5.0",
      TARGETED_DEVICE_FAMILY: '"1"',
    });
  // Else the file says that Swift code is of the kind "undefined".
  for (const file of Object.values(objects.PBXFileReference))
    for (const key of Object.keys(file))
      if (typeof file === "object" && file[key] === undefined) delete file[key];
}

// Apple signs it with a profile of its own. The TestFlight build leaves the
// widget out until scripts/apple-signing.mjs has made that profile.
const withWidget = (config) => {
  if (APPLE_PROFILE && !APPLE_WIDGET_PROFILE) return config;
  const withFiles = withDangerousMod(config, [
    "ios",
    (config) => {
      const { platformProjectRoot, projectRoot } = config.modRequest;
      const folder = join(platformProjectRoot, WIDGET);
      mkdirSync(folder, { recursive: true });
      const copy = (from, name) =>
        copyFileSync(join(projectRoot, from, name), join(folder, name));
      copy("widget", `${WIDGET}.swift`);
      const drawn = "modules/live-audio/android/src/main/res/drawable-nodpi";
      for (const name of pictures) copy(drawn, name);
      writeFileSync(join(folder, `${WIDGET}-Info.plist`), widgetPlist(config));
      return config;
    },
  ]);
  return withXcodeProject(withFiles, (config) => {
    addWidget(config.modResults, config.ios.bundleIdentifier);
    return config;
  });
};

// For TestFlight, GitHub's Mac signs with profiles made beforehand. Only the
// app itself and its widget: the packages cannot have one.
function sign(project) {
  const all = Object.values(project.pbxXCBuildConfigurationSection());
  for (const { buildSettings } of all) {
    if (!buildSettings?.PRODUCT_BUNDLE_IDENTIFIER) continue;
    Object.assign(buildSettings, {
      CODE_SIGN_STYLE: "Manual",
      DEVELOPMENT_TEAM: APPLE_TEAM,
      PROVISIONING_PROFILE_SPECIFIER: `"${
        /\.widget"?$/.test(buildSettings.PRODUCT_BUNDLE_IDENTIFIER)
          ? APPLE_WIDGET_PROFILE
          : APPLE_PROFILE
      }"`,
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

// The last one named works first, so the widget is there to be signed.
module.exports = (config) =>
  withWidget(
    withSignature(withRelease(withPods(withAllowed(withScene(config))))),
  );
module.exports.sign = sign;
