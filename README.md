# Shardfall

A small **3D survivor-arena roguelite** that runs in a browser and on a phone.

You move. Your shards fire on their own. Enemies swarm, you collect XP, pick one
upgrade per level, and try to survive ten minutes. At **9:00 the Warden** arrives
and starts slamming the floor. When you die you keep the **cores** you earned and
spend them on permanent upgrades, then go again.

- TypeScript + Three.js + Vite
- No art or audio assets (all geometry and sound are generated at runtime)
- ~150 KB gzipped, adds to a phone home screen
- Touch joystick + WASD

**[▶ Play the live build](https://punkrockpat617.github.io/shardfall/)** — deploys
automatically on every push to `main`.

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
  main.ts            starts the game, dev-only console handle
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
    screens.ts       title, level-up cards, pause, results
  style.css          all UI styling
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

**Phone install**

Open the live URL in Chrome/Safari, then *Add to Home Screen*. The manifest
is set up; adding 192px and 512px PNG icons is the one remaining step for a
"proper" PWA install prompt.

---

## Roadmap (rough order)

1. **Play 20 runs.** Write down the first three things that feel unfair or boring.
2. ~~**A boss at 9:00**~~ — done, `BOSS` in `config.ts`. Play it and tune the
   three numbers that matter: `hp`, `slamRadius`, `telegraph`.
3. **Two more weapons** that stack with the shard volley (e.g. a rotating orbit
   blade and a chain lightning).
4. **A second boss / elite variants** once one boss feels too predictable.
5. **PWA polish**: PNG icons, a tiny service worker for offline play.
6. **Wrap for the stores** with [Capacitor](https://capacitorjs.com/) when the
   web version is fun. The same build becomes an Android/iOS app; AdMob and
   in-app purchases plug in there. (iOS builds need a Mac or a cloud build.)
7. **Analytics + feedback**: a dead-simple "how was this run?" prompt beats
   guessing.

Do not add all of this. Pick the next one, ship it, repeat.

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
