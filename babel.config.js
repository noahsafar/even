module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
      'nativewind/babel',
    ],
    // react-native-worklets/plugin powers Reanimated v4 worklets and MUST be the
    // last plugin in the list. Without it, any reanimated worklet (used by
    // react-native-gifted-charts) throws "Reanimated plugin missing" at runtime.
    plugins: ['react-native-worklets/plugin'],
  };
};
