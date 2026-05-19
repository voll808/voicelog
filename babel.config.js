module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      [
        'module-resolver',
        {
          root: ['./'],
          alias: {
            '@': './src',
          },
        },
      ],
      // Must be last plugin — required for react-native-reanimated 3.x
      'react-native-reanimated/plugin',
    ],
  };
};
