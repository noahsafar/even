# EVEN — Competitive Landscape & The Trainer-Replacement Thesis

*Working doc for planning and investor Q&A. Figures are directional, sourced where noted.*

---

## 0. The one-line thesis

EVEN's real competitor isn't another gadget — it's the **human personal trainer** people pay $55–65 a session for. The goal is to give everyone who can't (or won't) pay for a trainer most of what a great trainer provides — objective technique coaching, programming, and accountability — for the price of an app subscription, and to do one thing no human trainer can: *feel the muscle and explain why a fault happens.*

---

## 1. The landscape — nobody does the whole thing

The pieces all exist, maturely, but in separate silos. No one fuses them into one low-friction consumer "trainer in your pocket."

| Category | Examples | What they do | What they miss |
|---|---|---|---|
| **EMG muscle wearables** | Myontec (Mbody), Athos (faded) | Real muscle activation, some + IMU | Elite/lab-priced or garment-friction; analysis not coaching; consumer-dead |
| **Camera form apps** | Olympic Weightlifting AI, CueForm, FormCheck, Tempo, Zenia | Phone-camera form scoring & cues (cheap, ~$10–13/mo) | **Blind to the muscle** — can't see effort, symmetry, or *why* a fault happens |
| **Velocity-based training** | Vitruve, Enode, Apple Watch | Bar velocity → load/intent | No form, no muscle, no symmetry |
| **General wearables** | WHOOP, Apple Watch, Xiaomi Watch 5 (wrist EMG), Meta Neural Band | Recovery, HR, steps; EMG emerging | Not lifting-technique coaching |
| **Research rigs** | Shimmer (EMG+motion+GSR), academic EMG+IMU | Prove fusion works (e.g. squat asymmetry 11.2%→4.6% via real-time feedback) | Lab-only, not products |

**The open space:** a consumer product that fuses muscle + motion + form into *one* technique read with cross-signal root-cause coaching. That's EVEN.

---

## 2. The real benchmark: a human personal trainer

In-person training averages **$55–65/session** in the US (range $40 budget → $300+ elite); online coaching is **$150–500/month**. EVEN's target is ~$10–15/month. So the bar isn't "be perfect" — it's "deliver enough of the trainer's value that paying hundreds a month feels optional."

### What a trainer actually does — and how EVEN stacks up

| Trainer job | Can EVEN do it? | Notes |
|---|---|---|
| **Real-time technique correction** | ✅ **Beats them** | Objective, every rep, and sees inside the muscle a trainer can't |
| **Spot left/right & weak-muscle issues** | ✅ **Beats them** | A trainer guesses by eye; EVEN measures |
| **Tell you when to push / stop (autoregulate load)** | ✅ Matches | Via bar velocity + fatigue signal |
| **Program design / progression** | ✅ Matches | App programs + auto-adjust |
| **Accountability & motivation** | ⚠️ Partial | App nudges, streaks, AI coach memory — but a human relationship is hard to fully replace |
| **Teaching a brand-new movement from zero** | ⚠️ Partial | Camera + library help; a coach physically guiding you is still better at first |
| **Spotting heavy lifts (physical safety)** | ❌ No | EVEN warns; it can't catch the bar |
| **Empathy, rapport, the human relationship** | ❌ No (by design) | Not the point — but it's why some people keep a trainer |

### Honest framing of "replace personal trainers"
EVEN won't replace *every* trainer for *every* person — and shouldn't claim to. What it credibly does:
- **Replaces the trainer for the ~majority who can't afford one** ($55+/session is out of reach for most lifters) — democratizing coaching is the real prize.
- **Is often *better* than a mediocre or distracted trainer** — objective, always-on, and it sees the muscle.
- **Augments the good trainers** — which is exactly the PT/clinic channel (sell *through* them, not only against them).

The sharpest pitch: *"A great trainer costs $250+/month and can only watch your form. EVEN costs less than a month of one, never misses a rep, and sees the muscle they can't."*

---

## 3. The Athos teardown — mapped to EVEN's design

Athos (MAD Apparel) raised ~$12M and built EMG+motion compression apparel. Its EMG was validated as comparable to a research-grade system — **so the tech worked**. It still failed on consumer, then retreated to enterprise B2B in 2022. The failures were product/positioning, not science:

| Why Athos failed | EVEN's design response |
|---|---|
| **Niche — "average consumer didn't need it"** | Target acute need (return-from-injury, rehab, weak-side); sell **outcomes**, not data |
| **Garment misery** — sweaty, non-breathable, hard to put on | Small reusable **pods + strap/pad**, breathable, <15s, no full garment |
| **Broke in months** — embedded electronics, washed to death; 90-day warranty | Separate durable **pod (brain)** from cheap replaceable **carrier (body)**; real warranty |
| **~$600 to enter** | ~$199–299 pods + subscription; modular cheap entry |
| **Baseline drift / skin-impedance variability** | Within-session **left-vs-right** comparison cancels much of it; validation study planned |
| **Sold graphs nobody acted on** | **One spoken correction per set**, root-cause framing, closed-loop programs |
| **Consumer→enterprise retreat** | Treat PT/clinic **B2B2C as a first-class path**, not an afterthought; make the consumer wedge genuinely compelling |

**Meta-lesson:** the sensor is the easy part. Winning is friction + durability + price + "so what." Athos proved the science and lost on all four.

---

## 4. Why now (what Athos never had)

- **AI root-cause coaching** — link the visible fault to the muscle cause; a real conversation, not a dashboard.
- **Cheap on-device pose estimation** (phone camera) for whole-body form fusion.
- **EMG going mainstream** — Xiaomi Watch 5, Meta Neural Band normalizing the word "EMG" for consumers.
- **Reusable dry-electrode pods** instead of woven-in, wash-degraded apparel.

---

## 5. What EVEN must nail to win (the checklist)

1. **Kill friction** — under 15s, no garment, grab-and-go.
2. **Sell the outcome** — "fix your weak side / train like you have a coach," never "muscle data."
3. **One decision per set** — root-cause cue, not a chart.
4. **Durability** — reusable brain, replaceable cheap carrier, real warranty.
5. **Prove the signal** — clean EMG on a real heavy set + a validation study vs research-grade EMG.
6. **Pick the beachhead with acute need**, then expand to skill sports and the PT channel.

If those six hold, "replace your personal trainer" is a claim you can actually back.

---

### Sources
- Personal trainer pricing 2026: fitbudd.com, bark.com
- Athos failure: kennethhurley.com (post-mortem), Busted Wallet, WhatsYourTech; accuracy vs research-grade EMG (PMC5950737); MAD Apparel timeline (IDTechEx)
- Myontec Mbody (EMG+IMU); 2026 camera form apps (CueForm, Titans-Grip roundup); real-time asymmetry reduction (PMC12864725); Shimmer EMG+motion biofeedback
