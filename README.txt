# QUANTUM GUITAR STUDIO — Foundation 0.1.0

This is the first standalone Progressive Web App foundation.

## Included
- Mobile-first studio interface
- Two independent guitar tracks
- Existing C# minor / 156 BPM starter arrangement
- Free tempo, key, scale and meter selection
- Scrolling pitch picker
- Add, edit, duplicate, delete and drag notes
- Save to browser storage
- Import/export JSON project files
- PWA manifest and service worker

## Important audio status
This foundation does NOT yet include a real guitar audio renderer. It intentionally does not use oscillator beeps as a fake guitar. The next engineering milestone is bundling a tested sample-based instrument engine and CC0 electric-guitar library into the app, then verifying playback on Android.

## Run locally
For a quick interface preview, open `index.html` in a browser. PWA installation/offline caching requires HTTPS hosting or localhost.

## Publish as an installable app
Upload the contents of this folder to a static HTTPS host (for example GitHub Pages). Open the HTTPS URL in Chrome on Android and choose "Install app" / "Add to Home screen".

## Architecture direction
Keep the composition model independent of instrument engines. Future instrument families can be added as separate voices: bass, synths, drums and vocals.


AUDIO ENGINE BETA
- Uses js-synthesizer (FluidSynth WebAssembly) via jsDelivr CDN.
- Download the small FreePats Fender clean guitar SF2 archive from the link in the app.
- Extract the .7z archive with an Android archive app (e.g. ZArchiver), then select the .sf2 file once in the app.
- The app stores the selected SF2 binary in IndexedDB on the device and reloads it on subsequent visits.
- This is an integration test build; verify Android browser compatibility before treating it as production-ready.

AUDIO ENGINE FIX 0.2.1: SoundFont load return value is no longer treated as a SoundFont ID; loading is awaited before MIDI note events.

AUTO INSTALLER 0.3: Downloads the FreePats CC0 Fender guitar 7z release, extracts its SF2 in-browser with 7z-wasm, loads FluidSynth, and caches the SF2 in IndexedDB. Requires HTTPS and internet for first installation.

SAME-ORIGIN AUDIO LOADER 0.4: fetches ./assets/guitar.sf2 from the GitHub Pages origin and caches the resulting binary in IndexedDB. The SF2 binary itself must be provided at that repository path; no remote redirect is used.
