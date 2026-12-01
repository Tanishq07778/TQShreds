const { getDefaultConfig } = require('expo/metro-config');

// node_modules is a real directory inside the project, so the default Expo
// config resolves every dependency (including npm-nested ones) without any
// WSL-specific module paths.
module.exports = getDefaultConfig(__dirname);
