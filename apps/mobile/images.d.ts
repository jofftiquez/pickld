// Images imported as modules (the What's new screenshots, shared with apps/web): Metro gives an asset id.
declare module '*.jpg' {
  const asset: number;
  export default asset;
}
