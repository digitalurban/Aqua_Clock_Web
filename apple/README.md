# Aqua Clock 2 for iPhone, iPad and Mac

The native app: SwiftUI with a full-screen `WKWebView`. It is **version 2.0 of the Aqua Clock already on the
App Store** (same bundle ID, `org.digitalurban.aquaclock`), so it ships as an update to everyone who has the app.

- **3D by default, the original one tap away.** The app bundles two tanks: this repo's 3D page (`Web/index.html`)
  and the original 2D app from [Aquarium-Time](https://github.com/digitalurban/Aquarium-Time) (`Web/classic/`).
  The 3D tank's Settings has *Switch to the original 2D tank*; the 2D tank's ⚙ menu has *3D Tank*. Each page
  asks the app to switch with `webkit.messageHandlers.aquaclock.postMessage({ tank })`; the app remembers the choice
  in `UserDefaults` (`tank` = `3d` or `classic`) and opens on it next time. In a browser neither button shows.
- **In the app the 3D page is the tank alone.** It opens in its full screen view, with no exit (there is no page
  behind it), and the touch-and-hold debug panel is off.
- **Works offline.** three.js is bundled (`vendor/`), the web font is left out, and the 2D tank is a static build.
  Pages are served from a custom `aquaclock://` scheme, not `file://`, so ES modules and `localStorage` behave as on the web.
- **Always up to date.** Before every build Xcode runs `tools/sync-apple.sh`, which copies `index.html` (pointing
  three.js at the bundled copy), `vendor/` and `classic/` into `AquaClock/Web`. After changing the 2D app, run
  `tools/build-classic.sh` to rebuild it into `classic/`.
- **Ready for review.** A privacy manifest (no tracking, no data collected), no non-exempt encryption, the screen is
  kept awake, and the Mac build is sandboxed with no network access.

## Shipping the update

1. Open `apple/AquaClock.xcodeproj` in Xcode. The team is preset to NAHN2KD3Q8 (digitalurban).
2. Pick an iPhone or iPad simulator, your own device, or **My Mac (Mac Catalyst)**, and press **Run** (⌘R) to try it.
3. In [App Store Connect](https://appstoreconnect.apple.com), open **Aqua Clock → + Version** and enter **2.0**.
4. In Xcode, set the destination to **Any iOS Device (arm64)** and choose **Product → Archive**, then in the Organizer
   **Distribute App → App Store Connect → Upload**.
5. For the Mac (optional): add the macOS platform to the app in App Store Connect, set the destination to
   **Any Mac (Mac Catalyst)**, then Archive and Upload again. To skip the Mac for now, untick Mac Catalyst under
   **General → Supported Destinations**.
6. Pick the build for version 2.0 and fill in the listing from [`/app/APP_STORE.md`](../app/APP_STORE.md):
   What's New, the screenshots in `app/screens/store/`, the support and privacy URLs, and the review notes.

## Notes

- **Version and build:** `MARKETING_VERSION` 2.0 and `CURRENT_PROJECT_VERSION` 1 are in the target's build settings
  (the store has 1.4, build 2). Bump the build number for every upload.
- **Minimum iOS is 16.0** (it was 15.0 for 1.4). Devices on iOS 15 keep version 1.4.
- **What changes for people updating from 1.4:** the app opens on the 3D tank. The 2D tank's settings (air, flow,
  sound, brightness) start from their defaults, because the old app kept them under Capacitor's own address.
- **Screenshots:** build Debug for the simulator, then `tools/shoot-store.sh <simulator udid> iphone` (or `ipad`).
  Debug builds take a `-query "?light=dusk"` launch argument to open the tank at one look.
- **Debug builds** can be inspected from Safari on the Mac, under **Develop → (device) → Aqua Clock**.
- The old Capacitor project in Aquarium-Time/ios is no longer what ships; leave it as the record of version 1.x.
