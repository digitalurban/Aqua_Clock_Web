# App Store update: Aqua Clock 2.0

Aqua Clock 2.0 is an **update to the existing app** ([id6760460959](https://apps.apple.com/gb/app/aqua-clock/id6760460959),
bundle ID `org.digitalurban.aquaclock`), not a new listing. Everyone who has the app gets the 3D tank as the new
default, with the original 2D tank one tap away in Settings. Copy below is ready to paste; the character limits are Apple's.

**Name** (30): `Aqua Clock` (unchanged)

**Subtitle** (30): `Where the fish tell the time`

**What's New in This Version** (4000):
> Aqua Clock 2 is here, and the tank is now in 3D.
>
> • A planted freshwater aquarium in real-time 3D: stones, sand, moss and stem plants, with light that comes down through the water.
> • 84 neon tetras gather every minute to spell out the time.
> • A pair of clownfish, ghost shrimp, snails on the glass and crabs among the rocks.
> • The light follows your clock, from bright day to a deep-blue night, or pick dawn, day, dusk or night yourself.
> • Settings for the number of fish, bubbles, creatures and clock mode.
>
> Love the original? The 2D tank is still here. Open Settings and choose "Switch to the original 2D tank"; the 2D tank's ⚙ menu has a "3D Tank" button to come back. The app remembers your choice.

**Promotional text** (170):
> New in version 2: the tank is now in 3D. Eighty-four neon tetras, clownfish, shrimp and snails, and light that follows the day. The original 2D tank is one tap away.

**Description:**
> Aqua Clock is an aquarium that tells the time.
>
> For the first fifteen seconds of every minute, a shoal of neon tetras swims into giant seven-segment digits and spells out the hour and minute. Then they break away and get on with their day, until the next minute comes round.
>
> A LIVING TANK, NOW IN 3D
> • A planted freshwater aquarium rendered in real time: stones and sand, moss, stem plants, rosettes and ferns.
> • 84 neon tetras that shoal, feed and spell the time.
> • A pair of clownfish that keep to their patch by the stones and race the neons to the food.
> • Ghost shrimp on the sand, snails crossing the glass, crabs among the rocks.
> • Glassy bubbles from the air stone and the pump.
> • Light that follows your clock: bright by day, warm at dusk, deep blue at night.
>
> MAKE IT YOURS
> • Feed the fish, or gather them to show the time whenever you like.
> • Choose the number of fish, the bubbles and which creatures live in the tank.
> • Turn the clock off for a plain aquarium.
>
> THE ORIGINAL, STILL HERE
> The flat, battery-light 2D tank that launched Aqua Clock is one tap away in Settings, with its water sound, air pump and flow controls. The app opens on whichever tank you used last.
>
> CALM BY DESIGN
> No ads, no accounts, no tracking, no internet needed. The screen stays on while it runs, so it is ready on a nightstand, an iPad on the shelf, or a window on your Mac.

**Keywords** (100): `clock,aquarium,fish,tank,time,ambient,desk clock,nightstand,relaxing,neon tetra,3d,screensaver`

**Support URL:** https://digitalurban.org/Aqua_Clock_Web/app/#support
**Marketing URL:** https://digitalurban.org/Aqua_Clock_Web/app/
**Privacy Policy URL:** https://digitalurban.org/Aqua_Clock_Web/app/privacy.html

**Category:** Entertainment (secondary: Lifestyle). Keep whatever the listing already uses if it differs.
**Age rating:** 4+ (no objectionable content)
**App Privacy:** Data Not Collected
**Copyright:** © 2026 digitalurban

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

**Review notes:**
> Version 2 replaces the app's 2D tank with a 3D one as the default and keeps the original 2D tank as an option. The app is self-contained, needs no login and makes no network requests. The fish form the time during the first 15 seconds of every minute; touch the screen to show the controls (show time, feed, light, settings). To see the original 2D tank: Settings → "Switch to the original 2D tank". In the 2D tank, the ⚙ button → "3D Tank" switches back.
