/**
 * Static image imports resolve to the numeric asset ID that React Native's
 * Image component expects. Expo's generated env types do not cover PNGs, so
 * declare the modules this project imports.
 */
declare module '*.png' {
  const asset: number;
  export default asset;
}
