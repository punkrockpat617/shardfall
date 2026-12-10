# Shardfall

A small **3D survivor-arena roguelite** that runs in a browser and on a phone.

You move. Your shards fire on their own. Enemies swarm, you collect XP, pick one
upgrade per level, and try to survive ten minutes. At **9:00 the Warden** arrives
and starts slamming the floor. When you die you keep the **cores** you earned and
spend them on permanent upgrades, then go again.

- TypeScript + Three.js + Vite
- No art or audio assets (all geometry and sound are generated at runtime)
- ~150 KB gzipped, installs to a phone home screen, works offline
- Touch joystick + WASD
- Same build also packages as a real Android app (Capacitor)

**[▶ Play the live build](https://punkrockpat617.github.io/shardfall/)** — deploys
automatically on every push to `main`.

**[⬇ Android APK](https://github.com/punkrockpat617/shardfall/releases/latest)** —
sideload it on a phone, no store needed.

---

## Run it

```bash
cd shardfall
npm install
npm run dev
```

Open http://localhost:5173.

### On your phone

Both devices on the same Wi-Fi. `npm run dev` prints a **Network** URL
(`http://192.168.x.x:5173`). Open that on the phone. If it doesn't load, allow
Node through Windows Firewall (private networks).

Hold the phone in **portrait or landscape** — the camera adapts to both.

### Production build

```bash
npm run build     # type-checks, then writes dist/
npm run preview   # serves the built game locally
```

---

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move | WASD / arrow keys | Drag anywhere on the play field |
| Fire | Automatic | Automatic |
| Pause | Esc / P | Pause button (top right) |
| Mute | M | Sound toggle on the title screen |

---

## Where the game lives

```
src/
  main.ts            starts the game; global error surface
  native.ts          Android/iOS glue (back button, fullscreen) — no-op on web
  pwa.ts             service worker registration (offline + safe updates)
  game.ts            the conductor: loop, state machine, spawning, combat
  config.ts          ★ all tuning numbers (speed, damage, spawn rate, run length)
  world.ts           lights, floor, arena ring, background crystals
  upgrades.ts        ★ the level-up pool and run stats
  core/
    input.ts         keyboard + floating touch joystick
    audio.ts         synthesized sound effects (WebAudio)
    fx.ts            particles, shockwave rings, screen shake
    save.ts          localStorage save + permanent upgrade definitions
  entities/
    player.ts        the player's 3D body and movement
    enemies.ts       ★ enemy types, AI, instanced rendering
    projectiles.ts   pooled instanced projectiles
    gems.ts          XP drops and magnetism
  ui/
    hud.ts           HP / timer / XP / kills
    screens.ts       title, level-up cards, pause, results, crash panel
  style.css          all UI styling

public/
  manifest.webmanifest   PWA name/icons/fullscreen
  privacy.html           privacy policy (linked from the title screen)
  pwa-*.png, favicon.ico, icon.svg

android/                 generated native shell (Capacitor) — commit it
capacitor.config.ts      app id, name, web dir
assets/icon.png          1024px source icon for the native app
```

★ = the files you'll edit most while tuning.

### How it works, in 30 seconds

- `game.ts` owns a state machine: `title → playing ⇄ levelup/paused → over`.
  Only `playing` advances the simulation.
- Collision is 2D distance on the x/z plane — no physics engine.
- Enemies, projectiles and gems are drawn with `InstancedMesh`, so hundreds of
  enemies cost one draw call per enemy type. That is why it runs on a phone.
- Sound is synthesized from oscillators and noise buffers — no files to load.
- Progress lives in `localStorage` under the key `shardfall.save.v1`.

---

## Tuning cheat sheet

| I want to… | Edit |
| --- | --- |
| Make runs shorter/longer | `RUN_SECONDS` in `config.ts` |
| Make it easier | lower `SPAWN` rate in `game.ts` (`updateSpawn`), or raise `PLAYER.maxHp` |
| More/fewer enemies | `SPAWN.maxAlive`, spawn interval in `game.ts` |
| Late-game difficulty curve | `DIFFICULTY` in `config.ts` (enemy HP/damage vs. time and player level) |
| Change starter weapon | `WEAPON` in `config.ts` |
| Make the boss easier/harder | `BOSS.hp`, `BOSS.slamRadius`, `BOSS.telegraph` in `config.ts` |
| Move the boss earlier/later | `BOSS.at` in `config.ts` (seconds into the run) |
| Add an upgrade | add an entry to `UPGRADES` in `upgrades.ts` |
| Change the endless late-run picks | `FALLBACK_UPGRADES` in `upgrades.ts` |
| Add an enemy | add to `ENEMY_DEFS` in `enemies.ts`, then include its index in `pickEnemyType` |
| Change shop prices/effects | `META_UPGRADES` in `core/save.ts` and `applyMeta()` in `game.ts` |

After changing anything, reload the page. The dev server hot-reloads.

### Reset your save

Open the browser console and run:

```js
localStorage.removeItem('shardfall.save.v1')
```

Or use the console handle in dev: `__shardfall` gives you the live game object.

---

## Ship it

The build uses **relative paths**, so `dist/` can be dropped almost anywhere.

**GitHub Pages (already wired up)**

`main` is the live version. `.github/workflows/deploy.yml` runs
`npm ci && npm run build` on every push and publishes `dist/` to
<https://punkrockpat617.github.io/shardfall/>.

So the whole release process is:

```bash
git add .
git commit -m "whatever I changed"
git push
```

Wait ~40 seconds, hard-refresh the live URL. That's it. `base: './'` in
`vite.config.ts` is what lets it live under the `/shardfall/` subpath.

**itch.io (10 minutes, optional)**

1. `npm run build`
2. Zip the *contents* of `dist/` (not the folder itself — `index.html` must be at
   the zip root).
3. Upload as a new project → Kind of project: **HTML** → check
   *"This file will be played in the browser"*.
4. Set the embed size to something phone-friendly (e.g. 960×600) and publish.

**Netlify / Vercel / Cloudflare Pages**

Connect the repo, build command `npm run build`, output directory `dist`.
Or drag the `dist` folder onto Netlify Drop.

**Phone install (PWA — no store)**

1. Open <https://punkrockpat617.github.io/shardfall/> in **Chrome on Android**
   (or **Safari on iPhone**).
2. Chrome: tap the install banner, or **⋮ → Add to Home screen**.
   Safari: **Share → Add to Home Screen**.
3. Launch it from the home screen. It opens fullscreen with no browser bars and
   keeps working with no signal each time after the first load.

The version is printed in small text at the bottom of the title screen
(`v0.3.3 · PRIVACY`). If the phone shows an older number, fully close the app
(swipe it out of the app switcher) and reopen it — the service worker downloads
the new build on the next launch and applies it then, never in the middle of a
run.

---

## Android app (real APK, free)

The repo ships a **Capacitor** shell in `android/`. It is not a rewrite: it loads
the exact same `dist/` build inside a native Android WebView, with the system
bars hidden, the screen kept awake, and the hardware back button wired to pause.

**Download a build**

Every `v*` tag builds and attaches an APK to
[Releases](https://github.com/punkrockpat617/shardfall/releases). To cut one:

```bash
# bump "version" in package.json first, then:
git add .
git commit -m "Release 0.3.3"
git push
git tag v0.3.3
git push origin v0.3.3
```

GitHub Actions (`.github/workflows/android.yml`) builds
`Shardfall-<version>.apk` and attaches it to the release in a few minutes.

**Install it on the phone**

1. Open the release page on the phone and download the `.apk`.
2. Chrome asks to allow installing from this source → **Settings → Install
   unknown apps → Chrome → Allow**, then tap the file again.
3. Play Protect may say the app is unknown. Tap **More details → Install
   anyway**; the APK is signed with a local debug key, which is expected for a
   self-built app.

**Build it yourself**

```bash
npm run android:sync   # build the web app and copy it into android/
npm run android:open   # opens Android Studio (needs Android Studio + JDK 21)
```

Or from the command line, with the Android SDK installed:

```bash
cd android
./gradlew assembleDebug
# -> app/build/outputs/apk/debug/app-debug.apk
```

The app id is `io.github.punkrockpat617.shardfall`; `versionName` comes from
`package.json` and `versionCode` is derived from it, so there is only ever one
version number to bump.

**Notes for the future you**

- `android/variables.gradle` pins **compileSdk 36** and **androidx.core 1.18.0**.
  The Capacitor template asks for 37/1.19.1, but Google's SDK repo does not
  publish platform 37 yet, so the template's defaults cannot build. When the
  platform ships, bump both together.
- The Android project is committed on purpose. That is what makes the CI build
  reproducible; `android/.gitignore` already excludes the copied web assets,
  build output, and `local.properties`.

---

## Google Play (when you're ready)

Play is a one-time **$25** account. The app already meets the technical side;
the work is paperwork and a testing window.

1. Create a **Google Play Console** account and an app named *Shardfall*.
2. Create an upload keystore once (keep it and its passwords safe — losing it
   means you can never update the app):

   ```bash
   keytool -genkeypair -v -keystore shardfall-upload.p12 -storetype PKCS12 \
     -alias shardfall -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 shardfall-upload.p12 > keystore.b64          # macOS/Linux
   # Windows PowerShell:
   # [Convert]::ToBase64String([IO.File]::ReadAllBytes("shardfall-upload.p12")) > keystore.b64
   ```

   Keep the `.p12` **and** both passwords somewhere you will not lose them.
   `android/app/build.gradle` expects PKCS#12 (`storeType "PKCS12"`) and reads
   the keystore path/passwords from `SHARDFALL_*` environment variables, which
   the workflow fills from the secrets below.

3. Add four repository secrets (Settings → Secrets and variables → Actions):
   `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
   `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
4. Push a tag. The same workflow then also builds a **signed `.aab`** and
   attaches it to the release; upload that file under *Production → Create new
   release*.
5. Fill in the store listing (screenshots, short description, privacy policy:
   <https://punkrockpat617.github.io/shardfall/privacy.html>), complete the
   content-rating and data-safety forms (the game collects nothing).
6. New personal developer accounts must run a **closed test with 12 testers for
   14 days** before production. Recruit from friends/Discord, not strangers who
   owe you a favour.

iOS is the same Capacitor project but needs Xcode, i.e. a Mac or a cloud Mac
(~$30/month). Everything above works without one.

---

## Roadmap (rough order)

1. **Play 20 runs.** Write down the first three things that feel unfair or boring.
2. ~~**A boss at 9:00**~~ — done, `BOSS` in `config.ts`. Play it and tune the
   three numbers that matter: `hp`, `slamRadius`, `telegraph`.
3. **Two more weapons** that stack with the shard volley (e.g. a rotating orbit
   blade and a chain lightning).
4. **A second boss / elite variants** once one boss feels too predictable.
5. ~~**PWA polish**: PNG icons, a tiny service worker for offline play.~~ Done —
   installable, offline, updates only between runs.
6. ~~**Wrap for the stores** with [Capacitor](https://capacitorjs.com/).~~ Done
   for Android: `android/` + `npm run android:sync`. Next is the Play Console
   closed test (12 testers / 14 days). iOS still needs a Mac or cloud Mac.
7. **Analytics + feedback**: a dead-simple "how was this run?" prompt beats
   guessing.

Do not add all of this. Pick the next one, ship it, repeat.

---

## If it ever looks frozen

A phone is a hostile place for a WebGL game, so the game now assumes things will
go wrong and fails loudly instead of silently:

- Every error thrown by a **tap handler** is caught. If a level-up card throws
  after the cards were hidden, the run is handed back and a panel appears with a
  **CONTINUE RUN** button.
- If the game is in the level-up state for two seconds with **no tappable card**
  on screen, it clears the pending level and resumes by itself.
- `window.onerror` / `unhandledrejection` anywhere in the app show the same
  panel with the real message and the build number, instead of a dead screen.
- Losing the **WebGL context** (low memory) is caught, and the panel offers a
  reload instead of a permanently frozen canvas.
- Backgrounding the app pauses the run. The Android build also keeps the screen
  awake, because a dimmed screen looked exactly like a freeze.
- The title screen prints the build (`v0.3.3 · ...`). If two phones disagree,
  the older one is running a cached build: close it fully and reopen.

If a panel ever appears, screenshot it. The message and build number are the
whole bug report.

---

## Known limitations (on purpose)

- One boss, one weapon family, no meta story — this is still a vertical slice.
- Enemies don't block your movement; they only pressure you with damage. Keeps
  movement feeling good with a thumbstick and avoids physics headaches.
- Balance was tuned against bots, not humans. The `config.ts` numbers are your
  friend.
- `npm run build` warns that the bundle is >500 KB. That's Three.js. It is
  149 KB gzipped and loads in about a second; the warning is safe to ignore for
  now.
- The GitHub APK is **debug-signed**. Perfect for your own phone and testers;
  Play submissions need the keystore described above.
- No ads, no analytics, no accounts, no network calls after the first load. The
  save is a single `localStorage` key.

---

## If you're new to this

This folder is already a git repo, already on GitHub, already deploying. So the
whole loop is three commands:

```bash
git add .
git commit -m "short note about what I changed"
git push
```

Nothing else. Push → Actions builds it → the live URL updates in under a minute.
If you break the build, the live site keeps running the last good version and
GitHub emails you. You cannot permanently destroy anything this way.

Good habits to build:

- Commit whenever something works, even if it's small.
- One change at a time. Change a number in `config.ts`, reload, see what happened.
- The dev server (`npm run dev`) hot-reloads on save; the live site only updates
  when you push.

### Useful git commands

```bash
git status            # what have I changed?
git diff              # what exactly changed?
git log --oneline     # my history
git restore .         # throw away unstaged changes (careful)
```

That loop — change one thing, look at it, commit — is the whole skill.
