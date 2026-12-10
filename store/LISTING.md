# Shardfall — Google Play listing copy

Paste-ready text for Play Console → **Grow → Store presence → Main store listing**.
Everything here matches what the game actually does; keep it that way if the
game changes. No other game's name appears anywhere (Play treats that as
trademark misuse), and there are no emoji or ALL-CAPS headings.

---

## App name (30 char max)

```
Shardfall
```

## Short description (80 char max — this is the real search field)

```
Ten minutes. One shard. Endless enemies. A sci-fi auto-shooter roguelike.
```

73 characters. Leads with the hook, then the genre words people actually search
("auto-shooter", "roguelike", "sci-fi").

## Full description (4000 char max)

```
Shardfall is a ten-minute sci-fi survival run. You do the moving. Your shard does the shooting. Everything else is trying to reach you.

A ring of crystal light, a floor of dust, and geometric swarms closing in from every side. You steer with one thumb, your shards fire on their own, and every level you pick one of three upgrades. Survive ten minutes and the run is yours. At nine minutes, the Warden arrives.

Ten-minute runs. Short enough for a queue, long enough for a build to come together. Die at eight minutes and you will want one more.

One thumb. Drag anywhere to move. Firing is automatic. Play in portrait or landscape, whatever your hand prefers.

Upgrades that stack. Split Shot, Piercing, Overclock, Pulse Core, Bloodletter, Vitality and more. Level them up as the run goes on and watch a slow start turn into a wall of light.

A real boss. At nine minutes the Warden wakes up and starts slamming the floor. Every slam is telegraphed by a ring on the ground. Learn the timing or lose the run.

Progress between runs. Every run leaves cores behind, even the ones that end badly. Spend them on permanent upgrades, then go again.

Runs offline. Installs to your home screen as a lightweight app. No connection needed after the first load.

No ads. No in-app purchases. No account. No data collected. No energy bars or timers.

Every shape, light and sound is generated in code, so the whole game is a few hundred kilobytes instead of a few hundred photos.
```

Notes:

- "No ads / no in-app purchases / no account / no data collected" are true today.
  If any of that ever changes, this text has to change on the same day.
- Do not add "like <some other game>" — Play removes listings that trade on
  another title's name. Describing the genre generically is fine.

## Category and tags

- App category: **Games → Arcade**
- Tags, in priority order (Google's list is fixed, up to 5): `Roguelike`,
  `Arcade`, `Shooter`, `Sci-fi`, `Single player`

## Contact details

- Email: `pat.cisterna@gmail.com`
- Website: `https://punkrockpat617.github.io/shardfall/`
- Privacy policy: `https://punkrockpat617.github.io/shardfall/privacy.html`

## Graphics

All paths are relative to this repo. Upload order matters: the first phone
screenshot is the thumbnail people see in search results.

| Slot | File | Spec |
| --- | --- | --- |
| App icon | `store/icon-512.png` | 512×512, 32-bit PNG, 226 KB |
| Feature graphic | `store/feature-graphic-1024x500.jpg` | 1024×500, 24-bit JPEG, 72 KB |
| Phone screenshot 1 | `store/screenshots/01-gameplay.png` | 1080×1920, 24-bit PNG |
| Phone screenshot 2 | `store/screenshots/02-upgrades.png` | 1080×1920, 24-bit PNG |
| Phone screenshot 3 | `store/screenshots/03-boss.png` | 1080×1920, 24-bit PNG |

Play wants 24-bit PNG/JPEG with no alpha for screenshots and the feature graphic,
and a 32-bit PNG for the icon. The three screenshots were captured at 3× scale
and downsampled, so text and edges are sharp at full size.

Regenerate the icon after changing `public/icon.svg`:

```powershell
powershell -File art/make-icon.ps1 -Out store/icon-512.png -Size 512
powershell -File art/make-icon.ps1 -Out public/maskable-icon-512x512.png -Size 512 -ArtScale 0.9
```

Regenerate a screenshot by opening `art/shot.html` on the dev server, posing the
scene with the `__pose*` helpers and capturing the 1080×1920 page.

## Release notes ("What's new", 500 char max)

```
First release. Ten-minute runs, automatic shard fire, upgrades that stack, and
the Warden at 9:00. Runs offline, no ads, no account.
```

## Message for recruiting closed testers

New personal developer accounts need 12 testers opted in for 14 continuous days
before production unlocks, so this is the long pole. Something short enough to
forward:

```
I put a small game on the Play Store and it needs 12 testers before it can go
public. It's a ten-minute sci-fi survival game, no ads, no sign-up, works
offline, and it's only a few MB.

If you can help: reply with the Google account email you use on your phone and
I'll add you to the test. Then open the link I send, tap "Become a tester", and
install it from Play. You just need to keep it installed for two weeks.
```

## Release checklist

1. Upload `Shardfall-<version>.aab` (not the APK) to **Closed testing → Create
   new release**. The package must read `io.github.punkrockpat617.shardfall`.
2. Confirm the build runs on a real phone before promoting anything.
3. New personal developer accounts need **12 testers opted in for 14 continuous
   days** before production access unlocks. Recruit them early; the clock only
   starts once the closed test is live.
4. Fill in the store listing above, then send for review.
