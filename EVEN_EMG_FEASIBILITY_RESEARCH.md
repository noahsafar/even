# EVEN — What Can sEMG Actually Predict? (cited feasibility research)

*Research pass run 2026-06-23. 5 search angles → 25 sources → 103 extracted claims → 25 adversarially verified (16 confirmed 2-0/3-0). Verdicts below tie each of the four prediction claims back to EVEN's existing design.*

> **Read this first — the one finding that reframes everything.** Absolute sEMG
> amplitude is *not comparable across sessions or across people.* Electrode-to-muscle
> distance (skin + fat) alone explains **up to 31% of amplitude variance**; electrode
> placement, equipment, and physiology add more; and even MVC normalization — the
> textbook fix — is unreliable because a person's "max" drifts trial to trial. **The
> reliable signal is always a *within-session, within-person comparison*** (left vs
> right, this rep vs the rep 20s ago, target vs synergist *right now*). Every EVEN
> feature that respects this is on solid ground. Every feature (or UI) that quietly
> requires cross-session absolute amplitude is standing on the weakest part of the field.

---

## The four prediction claims — verdicts

### 1. "Was the set near failure?" (RIR / proximity to failure)
**Verdict: PARTIALLY SUPPORTED — and EMG is the *weaker* of the two available signals.**

- Fatigue does move EMG predictably: as a muscle fatigues, **median frequency falls and RMS amplitude rises**, and this holds in *dynamic* (isotonic) contractions to failure, not just isometric holds. [S1050641198000212]
- But as a *quantitative* fatigue/failure predictor, EMG is mushy. The best single sEMG spectral fatigue index (Dimitrov FInsm5) explained only **37% of the variance** in muscle-power loss; combining two spectral parameters got to just **44%**. [S1050641109000583]
- The stronger signal is **velocity** (which EVEN already gets from the IMU). An *individualized* RIR-velocity model predicts reps-in-reserve with **<~2 reps mean error at 70–90% 1RM**. Crucially, this only works *individualized* — population models explained ~half the variance and failed at 70% 1RM. [PMC10901726]
- The human baseline this beats: lifters' own RIR guesses are systematically **too low early in a session** and only get accurate **near failure**. [PubMed 32881842]

**Implication for EVEN:** Your F1 instinct is right — *"velocity/tempo-based today; EMG-fatigue as the differentiator."* Keep velocity (IMU) as the **primary** RIR engine and EMG fade as a **corroborating** input, not the headline number. And RIR models must be **per-user**, calibrated from that user's own history — a generic model will be wrong. The live "~2 left, push / last good rep, rack it" framing is well-matched; a precise "Reps in reserve: 4" risks implying accuracy the science doesn't have early in a set.

### 2. "Was one side compensating?" (bilateral asymmetry)
**Verdict: PARTIALLY SUPPORTED — direction yes, precise % no. Within-session L/R is correctly the most defensible thing you do.**

- Within-session left-vs-right is the *right* design because it cancels the confounds that wreck absolute amplitude (same body, same session, same skin/fat → many error sources divide out).
- But it does **not** cancel all of them. There are **systematic differences between body sides and between muscles** in sEMG even in healthy people. [MDPI 25/9/2668] Left/right electrode placement is never perfectly symmetric, and **displacing an electrode measurably changes amplitude in a load- and direction-dependent way** (not a fixed offset you can subtract out). [PubMed 25542505] Asymmetric subcutaneous fat shifts it too. [uni-konstanz 252]
- Adjacent field (return-to-sport): limb-symmetry indices are genuinely useful but **imperfect as a clearance metric**, and the contralateral reference limb is itself a moving target. *(This claim was from a primary source but couldn't be re-verified before the session limit — treat as directional.)*

**Implication for EVEN:** Report **direction and a coarse band** ("left side noticeably behind," "roughly even") and trends, not a falsely precise *"left quad activation is 18% lower."* An 18% reading could be 8% physiology + 10% the electrode sitting 1cm differently. Your hero feature survives this fine — *which side is slacking* is robust; *exactly how much* is not. The MVP spec's PASS bar ("correct **direction** in ≥90% of trials, delta **tracks** the manipulation") is calibrated correctly; keep it there.

### 3. "Did technique break down?" (form degradation)
**Verdict: SUPPORTED on the motion (IMU) half; WEAKER on the EMG-pattern half. The reliable signal is motion.**

- Fatigue produces **detectable kinematic changes**: prolonged concentric phase, longer acceleration region, greater trunk forward-lean, more horizontal bar displacement — squat more than bench. Velocity-loss thresholds (10/20/30%) track performance decrements. *(Both from a primary VBT source, PMC12521083; couldn't be re-verified before the limit, but consistent with the broader VBT literature and the confirmed velocity findings above.)*
- EMG *can* add co-contraction / firing-pattern detail, but it inherits all the amplitude-comparability problems, so it's a supporting texture, not the spine.

**Implication for EVEN:** Your MVP doc already nails this — *"Feature 3's motion half does not [depend on the EMG gate]."* Drive form-breakdown detection primarily from IMU (ROM collapse, tempo decay, sticking point, bar-path drift) and use EMG to *explain why* ("the side that quits → the hip that shifts"), which is exactly your diagnose.ts root-cause story. That's the differentiator and it's well-founded.

### 4. "Is the target muscle actually being recruited?" (mind-muscle)
**Verdict: PARTIALLY SUPPORTED — real for big, well-separated muscles; limited by crosstalk for close/small ones.**

- Attentional-focus / biofeedback work shows you can **increase target-muscle activation** by cueing/feedback (the mind-muscle-connection literature). [ResearchGate 291018876]
- The hard limit is **crosstalk** — sEMG over one muscle picks up neighbors. Wider inter-electrode spacing and good placement reduce but don't eliminate it. [crosstalk refs] So you can reliably distinguish *pec vs not-pec*, *glute-dominant vs quad-dominant* — but **not** finely separate adjacent muscles (e.g. which head, or lat vs teres) from a single pad.

**Implication for EVEN:** Your "big muscles only" scoping (glute, pec, lat, quad) is exactly the correct line — the MVP PASS bar already concedes "fine selectivity between *close* muscles is out of scope — crosstalk." Live target-vs-synergist biofeedback (F3) is real **only when you put a puck on the synergist too** (your modular "dot system"), because the comparison must be *simultaneous and within-session*. Don't promise selectivity a single pad can't deliver.

---

## The spine: why between-session absolute amplitude is the field's hardest problem
*(This is the constraint that should shape the product more than any single feature.)*

- Absolute sEMG amplitude is **inherently variable** across placement, equipment, and physiology and **requires normalization** for any cross comparison. [MDPI 25/9/2668]
- **MVC normalization is itself unreliable** — a person's maximal force varies trial-to-trial (motivation etc.), so the reference you're dividing by isn't stable. [MDPI 25/9/2668]
- **Electrode-to-muscle distance (fat + skin) explains up to 31% of amplitude variance** and up to 16% of frequency variance. [uni-konstanz 252]
- Counterintuitive but important: in a between-day box-lifting study, **absolute RMS was *more* reproducible day-to-day than MVC-normalized RMS** (89% vs 73% of conditions reaching good reliability). [PMC5725798] Translation: the usual fix doesn't reliably fix it — so don't lean on cross-session amplitude at all.

**Hard product rule this implies:** anything phrased as a cross-session or cross-exercise *absolute* number ("Chest readiness 92%," "incline curls give 27% more activation than barbell") is built on the least reliable thing EMG does. Prefer **same-session comparisons** and **within-user trends of a stable, re-calibrated metric**, and frame cross-day claims as low-confidence trends, never precise percentages.

---

## Form factor: compression sleeve/suit vs reusable pods

**Verdict: the evidence pushes *toward* pods, not a suit — and a suit re-opens exactly the grave your own `EVEN_COMPETITIVE.md` already dug for Athos.**

- **Textile EMG can be signal-valid.** Athos's garment EMG was reported comparable to a research-grade (Biopac) system in amplitude and torque-EMG relationship, with similar between-trial variability (~12% vs ~10.7%). *(Primary source, ResearchGate 325227136; couldn't be re-verified before the session limit — but it matches your existing competitive note that "Athos's EMG was validated.")* So the science isn't the blocker.
- **The product is the blocker.** The same body of evidence shows why a suit is hard:
  - **Placement repeatability** is everything (§ above: displacement changes amplitude in a load-/direction-dependent way). A garment that shifts or sizes imperfectly *injects* the exact confound you most need to control. A pod on a consistent landmark with a fit guide is **more** repeatable than woven-in electrodes that move with the fabric.
  - **Contact/impedance failures are real**: even Athos's own validation reportedly **discarded ~18% of sets for poor electrode contact**. *(Unverified this run; primary source.)*
  - **Durability/sweat/sizing**: the Athos post-mortem [kennethhurley blog] and your own teardown already document garment misery, wash-degradation, ~$600 entry, and the consumer→enterprise retreat — *product* failures, not *science* failures.
- **EMG-pants/textile concepts** exist and validate as *concepts* [ResearchGate 346021018], but none has won consumer fitness — the unsolved parts are the un-sciencey ones (fit, laundry, cost, "so what").

**Recommendation:** Stay with **reusable pods + strap/pad** (your current design). It gives you *better* placement repeatability (which the research says is the dominant error source), separates the durable "brain" from a cheap replaceable carrier, kills garment friction, and lowers entry price. A sleeve is only worth revisiting later as an *optional premium carrier* for a specific limb (e.g. a quad sleeve for rehab) **after** the pod wedge is proven — never as the v1 form factor. Reversing this would be re-running the Athos experiment with their result already known.

---

## What this means for the app design (incl. the "Whoop-meets-coach" UI proposal)

The ChatGPT mock is directionally great on *philosophy* (hide EMG, sell outcomes, one decision per set) and that already matches EVEN's voice. Two cautions, straight from the science:

1. **The "Readiness: Chest 92% / Triceps 61%" home screen leads with the weakest science.** Per-muscle daily readiness requires comparing *today's* absolute amplitude/capacity to a *baseline from another day* — the exact cross-session absolute comparison that's least reliable. Keep per-muscle recovery (your F4) but frame it as **training-load-derived readiness with a confidence band** ("pecs likely under-recovered"), not a hard percentage that looks like a measurement.
2. **"Incline curls give you 27% more biceps activation"** has the same problem across *exercises* and *sessions*. You can honestly say it only if you measure both exercises **in the same session, same electrodes, back-to-back** and present it as that session's comparison — otherwise it's noise dressed as insight.

Everything else in the mock is well-founded **because it's within-session**: live biceps activation high/low, L/R difference *this set*, "activation plateaued after set 3," "one more hard set is likely enough." Those are the green-light features.

**Net:** EVEN's existing thesis (within-session L/R + root-cause linking + velocity-led RIR + big-muscle target feedback, on reusable pods) is the design the evidence supports. The research's main edits are about **calibrating claimed precision down** (bands and directions, not false percentages; per-user calibration; cross-session numbers as low-confidence trends) — not about changing the product.

---

## Sources (all primary unless noted)
- RIR-velocity individualized prediction: PMC10901726
- Subjective RIR accuracy near failure: PubMed 32881842
- Dimitrov spectral fatigue index / power-loss variance: ScienceDirect S1050641109000583
- MDF↓ / RMS↑ in dynamic contractions: ScienceDirect S1050641198000212
- sEMG normalization & MVC unreliability; side/muscle differences: MDPI Sensors 25/9/2668
- Electrode–muscle distance (fat) variance: ojs.ub.uni-konstanz.de/cpa/article/view/252
- Electrode displacement, trunk muscles: PubMed 25542505
- Absolute vs MVC-normalized between-day reliability: PMC5725798
- Limb symmetry index limits *(unverified this run)*: PMC11874420
- VBT velocity loss & fatigue kinematics *(unverified this run)*: PMC12521083
- Mind-muscle / attentional focus: ResearchGate 291018876
- sEMG crosstalk & inter-electrode spacing: ResearchGate 8674012, 51877959
- Athos textile-EMG validity *(unverified this run)*: ResearchGate 325227136
- Athos failure post-mortem (blog): kennethhurley.com/blog/the-failure-of-athos-wearable-technology
- EMG-pants textile concept validation: ResearchGate 346021018

*Caveat: items marked "unverified this run" come from primary sources but their adversarial re-check was cut short by the session token limit; treat as directional, not load-bearing.*
