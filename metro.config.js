const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Bundle 3D model assets (GLB) so they can be loaded via expo-asset.
config.resolver.assetExts.push('glb', 'gltf', 'bin');

module.exports = withNativeWind(config, { input: './src/global.css' });
