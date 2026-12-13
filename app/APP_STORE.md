# App Store update: Aqua Clock 2.0

Aqua Clock 2.0 is an **update to the existing app** ([id6760460959](https://apps.apple.com/gb/app/aqua-clock/id6760460959),
bundle ID `org.digitalurban.aquaclock`), not a new listing. Everyone who has the app gets the 3D tank as the new
default, with the original 2D tank one tap away in Settings. Copy below is ready to paste; the character limits are Apple's.

**Name** (30): `Aqua Clock` (unchanged)

**Subtitle** (30): `Where the Fish Tell the Time` (unchanged)

**Promotional text** (170, can be changed at any time without a new version):
> New in 2.0: a living 3D aquarium. Neon tetras gather every minute to tell the time, the light follows your day, and the original tank is just a tap away.

**What's New in This Version:**
> Aqua Clock 2.0 is our biggest update yet: the aquarium has been rebuilt from the ground up in real-time 3D.
>
> • A new planted tank with stones, sand, moss, stem plants and ferns
> • 84 neon tetras that gather every minute to tell the time
> • A pair of clownfish, ghost shrimp, snails and crabs
> • Lighting that follows the time of day, or choose dawn, day, dusk or night
> • New settings for fish, bubbles, creatures and clock mode
>
> Prefer the original? The classic 2D tank is still included. Open Settings and choose "Switch to the original 2D tank", and tap "3D Tank" in its menu to come back. Aqua Clock remembers your choice.

**Description:**
> Aqua Clock is a living aquarium that tells the time.
>
> Every minute, a shoal of neon tetras gathers in open water and swims into formation, spelling out the hour and minute in giant digits. Moments later they scatter back among the plants, and life in the tank carries on until the next minute comes round.
>
> A LIVING 3D TANK
> Version 2 rebuilds the aquarium in real-time 3D: a planted freshwater tank of stones and sand, moss, stem plants and ferns, with soft beams of light falling through the water.
>
> • 84 neon tetras that shoal, feed and tell the time
> • A pair of clownfish that guard their patch by the rocks
> • Ghost shrimp foraging on the sand, snails crossing the glass and crabs among the stones
> • Glassy bubbles rising from the air stone and pump
> • Lighting that follows your day, from bright morning to deep-blue night
>
> MAKE IT YOURS
> • Feed the fish and watch the shoal race for food
> • Call the fish together to show the time whenever you like
> • Choose how many fish swim in the tank, how lively the bubbles are and which creatures live there
> • Switch off the clock for a pure, calming aquarium
> • Pick dawn, day, dusk or night, or let the light follow the clock
>
> THE ORIGINAL, STILL HERE
> Prefer the classic look? The original 2D tank, with its water sound, air pump and flow controls, is one tap away in Settings. Aqua Clock remembers your choice.
>
> DESIGNED TO LEAVE RUNNING
> Aqua Clock keeps your screen awake, making it a beautiful bedside clock, an ambient display for your iPad or a calming companion on your desk.
>
> • No adverts
> • No accounts or sign-in
> • No tracking or data collection
> • Works completely offline

**Keywords** (100; the name's words are already indexed, so `aqua` and `clock` are left out):
`aquarium,fish,tank,time,ambient,bedside,desk,relax,calm,zen,neon tetra,clownfish,3d,screensaver`

**Support URL:** https://digitalurban.org/Aqua_Clock_Web/app/#support
**Marketing URL:** https://digitalurban.org/Aqua_Clock_Web/app/
**Privacy Policy URL:** https://digitalurban.org/Aqua_Clock_Web/app/privacy.html

**Version:** 2.0
**Copyright:** `2026 digitalurban`
**Age rating:** 4+ (no objectionable content)
**App Privacy:** Data Not Collected

The listing's locale is English (U.K.), so the copy uses British spelling.

## Screenshots (in `app/screens/store/`)

Taken from the real app in the iOS Simulator with `tools/shoot-store.sh`.

| Device | Size (portrait) | Files |
|---|---|---|
| iPhone 6.9" | 1320 × 2868 | `iphone-1…6-*.jpg` |
| iPad 13" | 2064 × 2752 | `ipad-1…6-*.jpg` |

Order: the clock by day, dusk, night, dawn, the shoal between minutes, the original 2D tank.
App Store Connect scales the 6.9" and 13" sets down for smaller devices.

**Mac:** the build is Mac Catalyst. The first time a Mac build is uploaded, add the macOS platform to the app
in App Store Connect (**App Information → + → macOS**); it needs its own screenshots (2880 × 1800). Run the app
on your Mac (**My Mac (Mac Catalyst)** in Xcode), size the window to 1440 × 900 and press ⇧⌘5. If you'd rather
not ship on the Mac yet, untick **Mac Catalyst** under the target's **General → Supported Destinations**.

## App previews (in `app/preview/`)

| Device | Size (portrait) | File |
|---|---|---|
| iPhone 6.9" | 886 × 1920 | `aqua-clock-preview-iphone.mp4` |
| iPad 13" | 1200 × 1600 | `aqua-clock-preview-ipad.mp4` |

28.5 seconds, 30 fps, H.264 High with a stereo AAC track (the original tank's water sound), within Apple's
15 to 30 second limit. Cut from the real app in the Simulator: the shoal gathering into the time, the clock at
night, the fish breaking away at dusk, the original 2D tank, and an end card. Captions are burned in.
To remake them: `tools/record-preview.sh <udid> <dir>` then `python3 tools/make-preview.py <dir> <out.mp4> [WxH]`
(`TOP=0` for an iPad, which has no Dynamic Island to crop out). In App Store Connect, set the poster frame to a
moment with the clock formed (around 0:09).

**Review notes:**
> Version 2.0 replaces the app's 2D aquarium with a real-time 3D aquarium as the default, and keeps the original 2D tank as an option. The app is fully self-contained: no login, no accounts and no network requests.
>
> How to review:
> • The fish form the time during the first 15 seconds of every minute.
> • Touch the screen to show the controls: show the time, feed the fish, change the light, and Settings.
> • To see the original 2D tank: Settings > "Switch to the original 2D tank".
> • To return to 3D: in the 2D tank, tap the gear button > "3D Tank".
