# Launch film

`tutorfren-launch.mp4`: a 60-second, 1920×1080 film of the app, built with [Remotion](https://www.remotion.dev) on the Ink Press template from [video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) (Apache-2.0).

Every screen in `public/shots/` is a capture of the real app, run in a browser (web build) against a local backend with **synthetic** demo data. It is not a recording from a phone, so motion between screens is animated in the film. The four-level "how right" meter is a film graphic using the app's own feedback messages; the app itself shows one message at a time.

## Render

```bash
npm install
# for the music version, first put video-shotcraft's assets/audio/bgm/house-vibez.mp3 in public/audio/bgm/
npm run render          # out/tutorfren-launch.mp4
npm run render:nobgm    # sound effects only
```

`npm run dev` opens the Remotion studio. Scenes, copy and timing are in `src/Film.tsx`.

## Credits

- Music: "House Vibez" by Lily J, Mixkit Stock Music Free License.
- Sound effects: Freesound, CC0. See `public/audio/sfx/FREESOUND-CREDITS.md`.
- Textbook pages visible in the captures are from the NCTB Mathematics textbooks.
- Remotion has its [own license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md); companies may need to pay for it.
