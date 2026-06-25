# EVEN — technique-coaching wearable for lifters (mobile prototype)

EVEN does ONE thing: it analyzes the **quality of the movement**, holistically,
and coaches you like a personal trainer — then goes further. Two sensor pods
(one per side) measure muscle activation (EMG) and motion (IMU); a propped-up
phone camera optionally adds body geometry (pose). EVEN fuses these into a
single **technique** read of each rep and set, and — the differentiator — when
it sees a visible fault it names the invisible *cause*: "your hips shift right
because your left side quits at the bottom."

There is **no separate symmetry score and form score**. Left/right balance and
muscle activation are *dimensions* of one technique analysis.

The hardware doesn't exist yet. This repo is the entire software product running
on a real phone via Expo Go, with all three streams **simulated** (pod EMG, pod
IMU, and a synthetic pose stream) so every metric, fault, and root-cause link is
demoable today.

## Run it (Expo Go — no native build)

```bash
npm install
npx expo start    # add --clear after dependency changes
```

Scan the QR with **Expo Go** (SDK 54). The app launches on your phone.

**Demo walkthrough:** onboard (name + calibrate) → land on the **Home dashboard**
(greeting, your technique trend + sparkline, this week's focus area, streak /
best / workouts) → **today's workout** from your rotating program (tap a planned
lift, or "train freestyle" to pick / auto-detect; **Edit plan** to build your own
split) → Start workout → watch the live **technique score**, rep counter, balance
meter, short instant cues (with a skeleton overlay when the camera is on), and the
smart-defaulted **weight pill** (pulled from last time, tap to adjust) → rest ~4 s
or tap End set → the between-set card shows ONE technique score, **confirm the
weight**, the **animated 3D body** with a **"Your rep ↔ How to fix"** toggle, the
dimension breakdown (the "why"), the L/R activation, and the single spoken
root-cause correction → See rep-by-rep for the trainer debrief with cause→symptom
links → End workout → a recap with a hero ring and any new technique best or
**weight PR** → the **Progress** tab shows the narrative ("you're evening out"),
technique trend, **personal records** (heaviest set + est. 1RM), and your
recurring issues.

**The model, flipped:** logging is a byproduct of getting coached, not a chore.
The pods auto-detect the lift and count reps; the only manual input is confirming
one smart-defaulted weight. Programs + history + PRs exist to give you a reason to
open it every session — the coaching is the headline.

## Coaching intelligence

Five capabilities a camera or a wristband physically can't do — each a pure,
tested `core/` engine over the same per-rep/per-set/history data:

- **Auto-regulation** (`core/autoreg/`) — measures TRUE reps-in-reserve from
  concentric-velocity loss + activation fade (velocity-based training), instead
  of you guessing. Live "spotter" on the set ("~2 left, push" → "last good rep,
  rack it"), and it auto-adjusts next session's load (push up when you left reps
  in the tank, hold when dialed in, back off when form broke). Feeds the
  smart-default weight directly.
- **Closed-loop weak-point fix** (`core/corrective/`) — detects your primary weak
  point → prescribes the specific corrective accessory work → **proves it's
  closing** over weeks ("left side 14% behind → 4% over 3 weeks"). See the **Fix**
  screen.
- **Mind-muscle biofeedback** (`core/mindmuscle.ts`) — live target-muscle
  recruitment vs what a strong rep should show. (Synergist-steal detection — lats
  vs biceps on a row — needs an extra puck on the synergist; that's the modular
  "dot system", not the bilateral pair.)
- **A coach that remembers you** (`core/coach/memory.ts`) — history-grounded lines,
  not generic tips ("3 sessions running your left side held even — that used to be
  your weak point"). Surfaces on Home and the **Progress** tab.
- **Per-muscle recovery + injury early-warning** (`core/recovery/`) — per-muscle
  readiness from training load ("your pecs are at 60% — maybe not bench today"),
  plus flagging the slow danger pattern before it's an injury ("your left side has
  been quietly compensating for 3 weeks"). See the **Recovery** screen.

Drive auto-regulation in the demo with the **Set taken to failure** scenario in
the Dev panel — watch RIR fall to 0 and the spotter call "last good rep".

Bottom tabs: **Home · Progress · Settings**. Bench press renders a real rigged
3D human; the other lifts use the procedural 3D figure.

**Driving a live demo:** open the **Dev panel** (link at the bottom of Home). Flip between the
ten scenario presets — the flagship is **Left glute under-active (squat)**,
which produces `left_underactive → hip_shift_R` and a cue that names the cause.
Toggle the **Camera** to switch between the Pods and Pods + Camera tiers and
watch geometry faults (knees caving, rounding back) appear/disappear with
confidence adjusting. Or turn the raw muscle/motion/geometry knobs directly.

## Scripts

```bash
npm run test        # vitest over src/core (pure TS, no RN involved)
npm run typecheck   # tsc --noEmit, strict
npm run lint        # eslint (expo config + core-purity import ban)
```

## Architecture

Two layers with a hard boundary (`src/core` is pure TypeScript — no React /
React Native / Expo, enforced by an ESLint rule):

```
src/core/
  types.ts              unified model: Dimension, DimScore, Fault, RepAnalysis, SetAnalysis
  math.ts               shared numeric helpers (trend, CV, stats)
  sensors/              SensorSource seam (EMG + IMU)
    SimulatedSensorSource.ts   ground-truth model → EMG + IMU + cached geometry
    BleSensorSource.ts         stub + documented GATT plan
    SimController.ts           technique fault knobs for the Dev Panel
  pose/                 PoseSource seam (geometry)
    SimulatedPoseSource.ts     synthetic keypoints from the same ground-truth model
    CameraPoseSource.ts        stub + documented on-device-pose plan
    bodyModel.ts / geometry.ts honest inverse pair: place keypoints ⇄ measure angles
  sim/                  rep model, motion model, 10 scenarios, linked-fault presets
  dsp/                  envelope (moving RMS), rep detection, exercise classifier
  technique/            THE ENGINE
    align.ts            fuse the 3 streams into one RepInput per rep window
    dimensions/         muscle (effort/balance/firing), motion (depth/rom/tempo/
                        control/path), geometry (alignment)
    faults.ts           detect faults from dims + cross-rep trends
    diagnose.ts         *** cross-stream root-cause LINKING (the differentiator) ***
    score.ts            confidence-weighted techniqueScore (safety caps it)
    arbiter.ts          topCorrection: safety > root cause > severity > confidence
    engine.ts           analyzeRep / analyzeSet
  coach/engine.ts       instant (in-set) + debrief (between-set) cues, one voice
  coach/memory.ts       history-grounded "coach that remembers you" notes
  autoreg/rir.ts        measured reps-in-reserve + next-session load prescription
  mindmuscle.ts         target-muscle recruitment read
  corrective/           weak-point protocols + closing-proof tracker (the flywheel)
  recovery/             per-muscle readiness + injury early-warning
  library/muscles.ts    which muscles each lift trains (recovery + mind-muscle)
  pipeline.ts           streams in → reps, instant cues, live RIR, SetAnalysis out
  __tests__/            44 vitest specs

src/app/      Expo Router screens (live, summary, review, [id], history, settings, dev)
src/store/    zustand: sensors (+ pose + camera), session, history, settings
src/hooks/    useSensorSource, usePipeline (30 fps), useSpeech
src/components/  Ring, DimensionBars, FaultList, SkeletonOverlay, TierBadge, …
```

### Two seams: sim → real hardware

The engine never knows whether data is simulated or real. Swap two lines in
`src/store/sensors.ts`:

```ts
const source: SensorSource = new SimulatedSensorSource(); // → new BleSensorSource()
const pose:   PoseSource   = new SimulatedPoseSource(...); // → new CameraPoseSource()
```

No screen, hook, store, or engine change. Both real implementations are
documented stubs (they need an EAS dev build — BLE for the pods, camera + an
on-device pose model for geometry — so they're out of scope for Expo Go). The
raw-EMG→envelope path real pods need is already built and tested.

### Tiers & confidence

- **Pods** (EMG + IMU): hands-free, always on. Scores muscle + motion
  dimensions; can still detect (and *link*) hip shift from lateral drift.
- **Pods + Camera**: adds the geometry dimension and geometry-only faults
  (knee valgus, spine flexion). Geometry cues **never** fire without the camera
  — the engine shows reduced confidence instead.

The flagship link (`left_underactive → hip_shift_R`) resolves in **both** tiers:
that's the point — the pods *feel* the cause a camera can't.

## Conventions

- **LEFT is always blue (`#36a2ff`), RIGHT is always lime (`#c6ff3a`)** in every
  waveform, meter, and skeleton.
- Color tokens live in `src/theme/colors.js`, shared with `tailwind.config.js`.
- The pose body model and the geometry measurement are exact inverses (shared
  constants), so the synthetic geometry pipeline is honestly exercised.

## Testing

`src/core` is pure TS, so vitest runs it natively. The specs cover: simulator
determinism + cross-stream consistency, the pose geometry round-trip,
**10/10 rep detection across every scenario**, classification, every dimension
scorer, fault detection, the **root-cause linking** (flagship in both tiers),
the topCorrection arbiter (safety wins; cause beats symptom), and all ten
scenarios end-to-end through the pipeline.

## Deliberate non-goals (v1)

Real Bluetooth, real camera pose, accounts/auth, a backend, payments, app-store
submission. Seams left for all of them: `BleSensorSource`, `CameraPoseSource`,
`lib/storage.ts`, and the framework-agnostic `core/`.
