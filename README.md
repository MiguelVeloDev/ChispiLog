# FRAME

FRAME is a private, local-first photo journal PWA. Photos, memory details and collections are stored on the current device in IndexedDB. There is no account, analytics, advertising, paid database or photo upload service.

## Run on a phone over the home Wi-Fi

1. On the computer, open the project folder in VS Code.
2. Double-click `iniciar-prueba-movil.cmd` (or run `npm run dev -- --host 0.0.0.0`).
3. Keep the terminal window open. On the iPhone, open the `Network` address shown by Vite in Safari while both devices use the same Wi-Fi.
4. The development address is for local preview. Reliable iPhone installation and offline use need an HTTPS site; do not treat this local preview as the final installed copy.

## Included

- Warm, mobile-first Inicio and Retos, with 31 specified challenges, search, status and category filters, challenge detail and random pending challenge.
- Real challenge completion from the photo picker. Completed challenges display the user's photo; the reference image is only used for pending challenges.
- Add free memories or associate a photo with a challenge. Optional date, place, current location and collections.
- Center crop and rotate controls. The original photo remains stored alongside the edited display copy.
- Album grid, year filter, favourites, calendar, full-screen photo view, editing, sharing and previous/next navigation.
- Custom collections with descriptions and multiple memories per collection.
- Map with optional coordinates, year filter and OpenStreetMap view. The map is loaded only when selected; coordinates are then sent to OpenStreetMap to display the map. The map itself needs an internet connection.
- IndexedDB records for challenges, memories, original and edited photos, completions, collections and collection links.
- `.frame.zip` export and restore, including photo originals, edited copies and metadata. Restore replaces the current device's FRAME data after confirmation.
- PWA manifest, icons and a service worker that caches the app shell and static assets after first load.
- Milestone badges for 1, 10, 25 and 50 completed challenges.

## Limits and next checks

- The specification defines 31 challenge titles. The remaining 19 are not invented and can be added when defined.
- Each iPhone stores its own data. Use the export/import copy to transfer memories manually; there is no automatic sync.
- Browser storage is not a permanent backup. Keep exported copies in Files or another place outside FRAME.
- The map requires the internet and is not cached for offline use.
- Physical iPhone installation, offline reload and AirDrop restore still need a final check on both phones.

## Build

```bash
npm install
npm run build
npm run preview
```
