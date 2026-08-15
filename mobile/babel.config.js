/**
 * LUSHE MINDS — Babel config.
 *
 * CRITICAL: `react-native-worklets/plugin` MUST be the LAST plugin. Reanimated
 * 4.x moved its Babel plugin into the standalone `react-native-worklets`
 * package. Without this entry, every Reanimated call fails inside the native
 * turbomodule bootstrap on production Android builds — the app crashes back
 * to the launcher ~1s after the splash, with no chance for JS ErrorBoundary
 * to catch it. This file previously did not exist, which was the root cause
 * of the recurring launch crash.
 */
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // Keep the worklets plugin LAST. If you add any plugin, add it ABOVE this line.
      "react-native-worklets/plugin",
    ],
  };
};
