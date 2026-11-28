# App Store assets (iPhone)

Screenshots for the App Store product page, checked against Apple's
[screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications).
The app is iPhone only (`supportsTablet: false`), so no iPad sizes are needed.

| Folder                                         | Pixels      | App Store Connect size                         | Use                                                 |
| ---------------------------------------------- | ----------- | ---------------------------------------------- | --------------------------------------------------- |
| `iphone/framed/6.9/`                           | 1320 × 2868 | iPhone 6.9" (Dynamic Island, large)            | Upload, files 01 to 08 in order                     |
| `iphone/framed/6.3/`                           | 1206 × 2622 | iPhone 6.3" (Dynamic Island, medium; required) | Upload, files 01 to 08 in order                     |
| `iphone/raw/6.9/`                              | 1320 × 2868 | iPhone 6.9"                                    | Unframed captures, if plain screens are preferred   |
| `iphone/creative/header-3840x1646.png`         | 3840 × 1646 | Product page header (21:9, PNG)                | Optional creative asset, iOS 27 and later           |
| `iphone/creative/search-results-3840x2560.png` | 3840 × 2560 | Search results (3:2)                           | Optional creative asset, iOS 27 and later           |
| `iphone/icon/`                                 | 1024 × 1024 | App icon                                       | Reference copy; the store icon comes from the build |

All files are sRGB with no alpha channel and no metadata; Apple takes 1 to 10 screenshots per size.
`scripts/check.sh` checks every file's size, type, color space and alpha.

## Upload

1. App Store Connect › Apps › Pickld › iOS App › the 4.0.0 version.
2. Previews and Screenshots › iPhone › 6.9" Display: drag in `iphone/framed/6.9/01-today.jpg` to `08-memories.jpg`.
3. Same section, 6.3" Display: drag in `iphone/framed/6.3/`.
4. Save. The first three show in search results.
5. Optional: Product Page Information › Header and Search Results › Header: drag in `iphone/creative/header-3840x1646.png`;
   Search Results: `iphone/creative/search-results-3840x2560.png`. Use Preview to check the crops on each device. They are
   reviewed with the version, or on their own from Asset Library, and can be swapped later without a new version.

## How they were made

- Captured on the iPhone 18 Pro Max Simulator (iOS 27.2) from a dev build against the local Supabase stack, signed in as
  a demo account with made-up people. The status bar is set with `xcrun simctl status_bar … override --time 9:41`.
- Photos and avatars are CC0 StockSnap photos with no faces, the same set as `apps/web/src/marketing/moments/`
  (credits in `apps/web/src/marketing/momentPhotos.ts`). Not the COCO placeholders in `design/images/`.
- `node store/scripts/frame.mjs` frames `iphone/raw/6.9/` at both sizes with the app's tokens and the site's Plus Jakarta
  Sans, then `store/scripts/check.sh` checks the results. Headlines and copy live in `frame.mjs`.
- `node store/scripts/banners.mjs` renders the header and search results art, with key art inside Apple's
  [art safe areas](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications)
  (header 1646 × 661 at x 1097, y 493; search 2168 × 1030 at x 836, y 765). `SAFE=1` writes outlined review copies to the
  temp folder.
