/**
 * Minimal Detox configuration for the Shift app.
 * Adjust device configurations as needed for iOS/Android.
 */
module.exports = {
  testRunner: 'jest',
  runnerConfig: 'e2e/jest.config.js',
  specs: 'e2e/**/*.test.js',
  behavior: {
    init: {
      reinstallApp: true,
      exposeGlobals: true,
    },
    cleanup: {
      shutdownDevice: false,
    },
  },
  apps: {
    "ios": {
      type: "ios.simulator",
      binaryPath: "./ios/build/Build/Products/Debug-iphonesimulator/ShiftApp.app",
      build: "xcodebuild -workspace ios/ShiftApp.xcworkspace -scheme ShiftApp -configuration Debug -sdk iphonesimulator -derivedDataPath ios/build",
    },
    "android": {
      type: "android.emulator",
      binaryPath: "./android/app/build/outputs/apk/debug/app-debug.apk",
      build: "cd android && ./gradlew assembleDebug assembleAndroidTest -DtestBuildType=debug",
      device: {
        avdName: "Pixel_5_API_33",
      },
    },
  },
  configurations: {
    "ios.sim": {
      device: { type: "iPhone 14" },
      app: "ios",
    },
    "android.emu": {
      device: { avdName: "Pixel_5_API_33" },
      app: "android",
    },
  },
};
