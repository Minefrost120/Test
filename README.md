# NIGHTSHIFT: AFTER HOURS

A complete browser-based 3D survival horror game set in the **Starlight Family Diner**.

You are the overnight security guard. Watch fourteen cameras, manage a finite power budget, operate two mechanical security doors, two hallway lights and a central ceiling-vent shutter, and survive until 6 AM. Five original animatronics move independently through the restaurant and its ducts. They are not on your side.

Everything in the game is original: character designs, restaurant layout, story, newspaper clippings, UI, and every sound (synthesized at runtime with the Web Audio API). No assets or characters from existing horror games are used.

## Run it

Requires **Node.js 20+** and a browser with **WebGL 2** (current Chrome, Edge, Firefox or Safari; hardware acceleration recommended).

```bash
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:3001`). Click anywhere once to unlock audio.

Production build:

```bash
npm run build
npm run preview
```

The production output is written to `dist/`.

## Controls

| Action | Default |
| --- | --- |
| Left door | `A` |
| Right door | `D` |
| Left hallway light | `Q` |
| Right hallway light | `E` |
| Security tablet | `Space` |
| Central VENT SEAL | `V` |
| Cycle cameras | `←` / `→` or mouse wheel |
| Select camera | Click the camera list or the floor plan |
| Pause | `Esc` |
| Look around | Mouse / touch drag |
| Restart shift | `R` |
| Debug overlay (development only) | `F3` |

All gameplay bindings can be remapped in **Settings → Controls**. The on-screen door/light/tablet controls are also clickable, and door/light buttons in the office are real 3D raycast targets.

On phones and tablets the game uses the same layout with touch controls: drag anywhere on the office to look, tap the on-screen door/light/tablet/pause controls, and use the camera strip or **PREV / NEXT** buttons while the tablet is open. The settings, pause and menu screens scroll rather than clipping on short screens.

## The game

### Structure
- **Five campaign nights**, each with its own per-character AI profile. Night 1 introduces the office and cameras; Night 2 introduces Grimble's duct movement and teaches the vent seal; Night 3 is the first night where he can reach the office grille; Nights 4 and 5 escalate all five threats.
- **Custom Night** unlocks after Night 5, with five independent 0–20 sliders (including Grimble), presets, randomisation, deterministic scoring and a persistent high-score board.
- **Night 6 / After Hours** is a secret shift. Recover all three hidden newspaper clippings in the office to unlock it; completing Night 5 alone never grants access, including after migrating an older save. Completing it records the alternate ending.
- **Payroll** is the end-of-shift screen for campaign and After Hours. Reaching 6 AM prints an itemised company receipt in company scrip: employee number, position, location, shift, hours, base rate, differential, power-efficiency bonus, deductions and net pay, with a signature line and approval stamp. It is the only way to continue to the next night. Most receipts are ordinary; later shifts occasionally print a line that payroll should not have written down.
- **Progression** is stored in IndexedDB with a versioned schema, validation and migration; settings live in localStorage. A blocked or corrupt save falls back safely rather than wiping progress.

### The restaurant
Eleven connected rooms: Main Stage, Dining Room, Arcade, Backstage, Kitchen, West Hall, East Hall, West Corner, East Corner, Storage and Party Room. The two office doorways open directly onto the corners. Enemy movement is restricted to real doorway edges in the room graph; they cannot teleport through walls.

### The animatronics
- **Barnaby the Bear** — heavy, slow, presses the east side. Close the right door.
- **Marlow the Rabbit** — tall and aggressive, comes down the west side. The left hallway light makes him retreat.
- **Pepper the Hen** — moves while your attention is elsewhere, interferes with camera feeds and uses the kitchen.
- **Vex the Fox** — a pressure enemy in Storage. His meter builds while ignored; checking CAM 10 calms him. If it fills, he runs a fast warning sequence.
- **Grimble the Mole** — the fifth character, a vent-only threat. He crawls from the kitchen duct through the junction and low approach to the central office grille. He never uses the room graph or the side doors. Watch CAM 12–14, listen for scraping overhead, and seal the vent (`V`) before he reaches the grille. An early seal burns power; the shutter only holds while powered.

Each of the four room animatronics has a full procedural rig and eight animation clips. Grimble has his own rig and eight clips: Idle, Crawl, Look, Scratch, Reach, Drop, Jumpscare and Retreat.

### Story and evidence
The diner closed years ago and the night shift kept running. Six people vanished from a private party in March 1991; the company walled up the room, removed it from the floor plan, kept paying the missing staff, and told the newspapers the building was empty. The five characters each carry a different kind of residue from that night, and only Grimble remembers the building rather than the performance.

The mystery is assembled from cross-referenced evidence rather than a single exposition scene:
- **Phone recordings** — one original script per night, with five different speakers and a sixth recording that should not exist. Every transcript is filed in Extras after the shift starts.
- **Office evidence** — three newspaper clippings (which still unlock Night 6), plus three clickable company documents hidden around the desk and walls: Work Order 6-B, an employee complaint and the Moon Room booking slip.
- **Archive** — 15 files and 14 tapes including newspapers, incident reports, insurance schedules, payroll extracts, personnel actions, staff memos and seven recovered cassettes. Documents deliberately contradict each other. Reading two related documents can produce a discovery of its own.
- **Personnel dossiers** — one biography per character, unlocked by completing their introductory night. Each character is haunted differently.
- **Rare camera phenomena** — a face in the feed, a shadow crossing a room, a character turning to face the camera and an annex that is not on the floor plan. They are cosmetic and never cause a death.
- **Extras** — tabbed archive with FILES, TAPES (transcript playback), PERSONNEL, SCARES, SECRETS and RECORDS. Locked entries show what is missing without revealing contents; nothing is unlocked at boot.
- **Endings** — Night 5 closes the diner and pays the final shift. Night 6 preserves the existing After Hours ending. Recovering every tape, the booking, the ledger, the closure note and all three clippings unlocks an optional second ending, *The Sixth Guest*, after surviving Night 6 again.

### Systems
- **Power**: base 0.035%/s, tablet +0.055%/s, each closed door +0.085%/s, each hallway light +0.065%/s, sealed central vent +0.08%/s. Five usage bars show exactly what is drawing current. Warnings at 25% and 10%. At 0% the doors are forced open, the vent shutter releases, the tablet and lights die, the fan stops, and a scripted blackout encounter begins with a variable delay and a final warning.
- **Clock**: 12 AM → 6 AM, 90 real seconds per in-game hour by default (configurable 60/90/120 in Settings), driven by a fixed-step simulation with clamped deltas.
- **Cameras**: all fourteen feeds are live renders of the actual 3D scene through `THREE.WebGLRenderTarget` at 640×360 (scaled by graphics preset). CAM 12–13 sit inside the real duct network and CAM 14 watches the office grille, so Grimble is rendered at his current stage rather than on a fake overlay. The kitchen feed is intentionally obstructed and audio-led. The tablet chrome includes a clickable floor plan, dashed vent route and signal diagnostics.
- **Post-processing**: EffectComposer with restrained bloom, film grain, vignette, chromatic aberration, static/interference shaders and a full 3D jumpscare presentation.
- **Audio**: fully synthesized original ambience, fan, electrical hum, doors, lights, camera static, footsteps, servos, phone recordings, power-down, hour chime, music box, heartbeat, victory and five distinct jumpscare screams. Positional audio is attached to each animatronic; Grimble's scrape, breath and bang sounds pan toward the ceiling vent.
- **Accessibility**: reduced-motion mode reduces shake, flashes and static intensity; subtitles for all phone recordings; volume, brightness, resolution scale and graphics presets.
- **Graphics presets**: LOW / MEDIUM / HIGH / ULTRA change shadows, bloom, pixel ratio cap, feed resolution, dust and light shafts. A WebGL 2 failure shows an actionable error instead of a black screen.
- **Performance mode**: a Settings toggle for older phones and laptops. It overrides the graphics preset with the low-cost path, disables the post-processing composer, shadows, film effects and expensive UI backdrop blur, and reduces the live camera feed resolution. It is enabled by default on touch devices and low-core machines, and remains a normal persisted setting after that. Anti-aliasing is chosen at launch, so that one option takes effect on reload.

## Testing

```bash
npm run typecheck   # strict TypeScript
npm test            # Vitest: power, clock, nights, saves, pathfinding, doors, attacks, blackout, vent AI, payroll and archive unlocks
npm run build       # typecheck + production bundle
npm run test:e2e    # Playwright: office, paycheck, evidence archive, full campaign + reloads, Night 6, Custom Night, death/retry, mobile
```

`npm run test:e2e` expects a Chromium install for Playwright (`npx playwright install chromium`) and starts its own Vite server on port 3001. Browser tests run headlessly on software WebGL, so they seed the LOW/performance path and can take about four minutes. On minimal Linux images the browser also needs system libraries (`npx playwright install-deps` with root, or the distro equivalents); the campaign test uses the development `finishNight` hook to skip the nine-minute hour waits while exercising every night's real unlock, victory, save and reload path.

## Project layout

```text
src/
  main.ts                 entry point and style imports
  game/                   Game orchestrator, loop, clock, state, events, saves, input, audio, assets
  world/                  restaurant, rooms, graph, lighting, atmosphere, vent network
  office/                 office, doors, lights, tablet, central vent, office controls
  cameras/                fourteen cameras, vent cameras, live feed renderer, feed shader, floor plan
  enemies/                four room animatronics + Grimble, AI, pathfinding, manager
  systems/                power, blackout, nights, difficulty, attacks, interaction, achievements, secrets, scoring, phone, story archive, payroll
  story/                  original lore: night recordings, files, tapes, dossiers and ending conditions
  effects/                composer, grain, static, glitch, jumpscare
  ui/                     all screens, HUD, payroll receipt, evidence archive, debug overlay
  styles/                 global, menu, office, cameras, effects, story/payroll
  tests/                  Vitest suites
tests/e2e/                Playwright browser tests
```

## Known limitations

- Characters and props are **procedurally built from Three.js geometry** rather than authored GLB files. The project uses no external model pipeline; this keeps it self-contained and original, but it is not equivalent to hand-sculpted production art.
- Audio is synthesized in the browser rather than recorded; it is intentionally stylised and low-fi.
- The game is designed for a landscape-first desktop experience, but touch play is supported in portrait and landscape; the office control bar and tablet are rearranged for narrow screens.
- Custom Night and the sixth night require progression; use the Extras archive to see what is still missing.
- The debug overlay (`F3`) exists only in development builds.

## Credits

Design, code, procedural art and synthesized audio: the NIGHTSHIFT project. Built with Three.js, TypeScript, Vite, zustand and the Web Audio API.
