/* eslint-disable @typescript-eslint/no-require-imports */
// Tells the Android app which Google project brings its notifications. The file
// google-services.json comes from the owner's Firebase project and stays out of
// the repository: ~/.tcafe-android, or the path in GOOGLE_SERVICES. Without it
// the app is built all the same, and says that it cannot turn them on.
const { existsSync, readFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { AndroidConfig, withStringsXml } = require("expo/config-plugins");

/** What Google's own Gradle plugin would write, from the same file. */
function namesIn(text, bundle) {
  const { project_info: project, client } = JSON.parse(text);
  const app = client.find(
    ({ client_info: info }) =>
      info.android_client_info?.package_name === bundle,
  );
  if (!app) throw new Error(`google-services.json is not for ${bundle}`);
  return {
    google_app_id: app.client_info.mobilesdk_app_id,
    gcm_defaultSenderId: project.project_number,
    google_api_key: app.api_key[0].current_key,
    project_id: project.project_id,
  };
}

module.exports = (config) =>
  withStringsXml(config, (config) => {
    const file =
      process.env.GOOGLE_SERVICES ??
      join(homedir(), ".tcafe-android", "google-services.json");
    if (!existsSync(file)) {
      console.warn(`No ${file}: this app cannot get notifications.`);
      return config;
    }
    const names = namesIn(readFileSync(file, "utf8"), config.android.package);
    for (const [name, value] of Object.entries(names))
      config.modResults = AndroidConfig.Strings.setStringItem(
        [{ $: { name, translatable: "false" }, _: value }],
        config.modResults,
      );
    return config;
  });
module.exports.namesIn = namesIn;
