# EVEN — MVP Prototype Spec (the $200 truth test)

**Purpose:** prove, on real lifts, that the three core features are technically feasible — *before* spending real money on a custom device. This is the experiment that de-risks the whole company.

**The three features this prototype must demonstrate:**
1. **Which side is slacking** (left/right muscle effort) — the hero, most reliable
2. **Whether you're hitting the muscle** (target-muscle activation) — big muscles only
3. **Where your form breaks down** (range / tempo / control over the rep)

**The one thing that gates all of it:** can you get a clean enough EMG signal off a muscle during a *real, heavy, sweaty, dynamic* set? Features 1 & 2 live or die on this. Feature 3's motion half does not. So the signal-quality test below is the make-or-break.

---

## 1. Bill of materials (~$150–250; ~free with Yale CEID gear)

| Part | What | Approx |
|---|---|---|
| 2× EMG sensor | MyoWare 2.0 (Adafruit) or comparable EMG module | ~$80 |
| MCU + IMU + BLE | Arduino Nano 33 BLE Sense (IMU built in) ×1–2, **or** ESP32 + MPU-9250/BNO055 | ~$45–90 |
| Disposable gel electrodes | Ag/AgCl pack (for the clean-signal baseline) | ~$15 |
| Dry electrode materials | conductive fabric / silicone samples (for the realistic test) | ~$20–40 |
| Misc | breadboard, jumper wires, LiPo + USB | ~$25 |
| *(optional)* research-grade reference | OpenBCI Ganglion (4-ch) for validation | ~$500 |

> **Sequencing trick:** prove the signal with **gel electrodes first** (best case — isolates "is the underlying signal usable?"). *Then* repeat with **dry electrodes** to measure the consumer-realistic penalty. Don't fight both problems at once.

---

## 2. The rig

```
EMG (L) ─┐
EMG (R) ─┼─► MCU (Nano 33 BLE Sense / ESP32) ──BLE──► phone app
IMU  ────┘        (sample ~1 kHz EMG, ~100 Hz IMU)        │
                                                          └─ swap SimulatedSensorSource
                                                             for BleSensorSource (already stubbed)
```

- Stream raw EMG + IMU over Bluetooth into the **existing app** by implementing `BleSensorSource` (the seam is already there). This is the moment the simulator becomes real.
- Log raw data to file too, so you can analyze offline.

**Test exercises:** **bench press** (pecs, L/R) and **back squat** (quads/glutes, L/R) — both bilateral with homologous muscles on each side. Work at a real **70–80% 1RM** for 5–8 reps; do multiple sets and **re-don the sensors on a second day**.

---

## 3. THE GATE — signal-quality test (do this first; everything depends on it)

**Question:** during a real working set, is each rep's muscle activation clearly readable above noise and motion artifact?

**Measure (per set):**
- Per-rep **activation burst** clearly separable from rest baseline.
- **SNR**: mean envelope during contraction ÷ mean envelope at rest.
- **Artifact check**: do movement-artifact spikes break rep segmentation?
- **Repeatability**: re-don on day 2, same muscle — comparable activation pattern.

**PASS bar (all must hold):**
- Per-rep activation peak **≥ 3× resting baseline** during a heavy set.
- Reps are **reliably detectable in ≥ 90%** of reps across ≥ 3 sets and ≥ 2 days.
- Motion artifact does **not** routinely exceed the muscle signal (rep bursts stay distinguishable).
- Dry electrodes degrade signal but **still clear the bar above** (gel can be the fallback if not).

**FAIL / rethink if:** bursts are buried in noise on heavy/sweaty sets, artifact swamps the signal, or dry electrodes are unusable and gel is impractical for a product. → This tells you the hard truth cheaply: the consumer signal problem isn't solved yet, and you fix electrodes/placement/filtering before spending on a device.

> Optional but ideal (free at a Yale biomechanics lab): record your sensor **next to a research-grade EMG** on the same muscle and confirm they track. That's the gold-standard validation the credible papers did.

---

## 4. Feature tests + pass/fail

### Feature 1 — Which side is slacking (symmetry) — *the hero*
- **Test:** induce a *known* asymmetry — e.g., hold more load on one side (offset/unilateral work), or use a lifter with a documented weak side, or fatigue one side first.
- **PASS:** system reports the correct **direction** (which side is doing more/less) in **≥ 90%** of trials, the reported delta **tracks** the manipulation (bigger imbalance → bigger number), and within-session test–retest is **consistent** (re-measure same set-up, similar reading).

### Feature 2 — Whether you're hitting the muscle (activation) — *big muscles only*
- **Test:** target-muscle ON vs OFF. e.g. glutes: a cued glute-dominant hip thrust vs a deliberately quad-dominant pattern; lats: a proper lat-driven row vs a biceps-yank.
- **PASS:** target-muscle activation is **clearly higher** when correctly engaging vs the wrong pattern, **reliably**, for big separated muscles (glute, pec, lat, quad). (Accept that fine selectivity between *close* muscles is out of scope — crosstalk.)

### Feature 3 — Where form breaks down (motion) 
- **Test:** induce faults — shallow/short reps, ROM collapse near failure, slowing tempo, a sticking point.
- **PASS (IMU):** flags the **correct rep/phase** where range shrinks, tempo runs away, or the bar stalls. ROM-reduction and tempo-decay detection match what you intentionally did.
- **STRETCH (camera):** phone pose flags gross geometric faults (knee cave, depth) — good for gross faults/trends, not precise; defer to after the EMG gate passes.

---

## 5. Milestones (do in order; stop and decide at the gate)

| # | Build | Done when |
|---|---|---|
| M1 | One EMG + IMU → BLE → app (`BleSensorSource`) | Real waveform from your pec drives the app |
| M2 | **Signal-quality GATE** (gel, then dry), bench + squat, 2 days | Pass bar in §3 met — **GO/NO-GO decision** |
| M3 | Second channel (bilateral) → Feature 1 | Symmetry test passes (§4.1) |
| M4 | Feature 2 (activation) + Feature 3 (motion form) | Both pass (§4.2, §4.3) |
| M5 | *(optional)* validation vs research-grade EMG | Sensor tracks lab EMG |

---

## 6. The decision this unlocks

- **All gates green** → the thesis holds; now it's worth investing in the wearable/custom-PCB prototype.
- **Signal gate red** → you learned the hardest truth for ~$200, not ~$15k. Fix electrodes/contact/filtering (or rethink form factor) before spending more.
- **Symmetry works but activation/form are noisy** → ship the symmetry hero first; that alone is a differentiated product.

**Bottom line:** this build's real job isn't to look like a product — it's to answer *"can I get a trustworthy muscle signal on a real heavy lift, and does the left/right story hold up?"* Answer that, and every bigger decision gets easier.
