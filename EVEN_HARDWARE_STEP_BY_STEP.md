# EVEN — Build Your First Prototype (zero hardware experience)

A true beginner's guide. The goal of this whole document is **one thing**: get a real muscle signal showing up on your screen, then prove it stays clean during a heavy lift. Everything else comes after.

**The big mindset shift:** you do NOT need Bluetooth, the app, or even soldering to start. Your first milestone is just *"flex my arm → see a line jump on my laptop."* That can happen in an afternoon. We build up from there.

---

## ⚠️ Read this first — the one safety rule

Surface EMG is safe (you're only *reading* tiny muscle signals, not sending anything in). But there's one real rule:

> **When electrodes are stuck to your body, power the setup from a battery, a USB power bank, or a laptop running on its own battery (unplugged from the wall). Never while it's plugged into a wall outlet.**

This "isolation from mains" is standard practice for anything touching your skin. Easy to follow: just unplug your laptop while you're wearing the electrodes, or run the board off a USB battery pack.

---

## What you'll buy (~$120–160)

| Item | Why | Where | ~Cost |
|---|---|---|---|
| **2× MyoWare 2.0 Muscle Sensor** | reads muscle activation (one per side) | Adafruit / SparkFun | ~$80 |
| **Arduino Nano 33 BLE Sense (Rev2)** | the "brain" — has Bluetooth AND a motion sensor built in, so you wire less | Arduino / Adafruit | ~$45 |
| **Gel electrodes** (pack of ~50+) | stick the sensor to your skin (best signal) | Amazon / drugstore "TENS electrodes" | ~$15 |
| **Jumper wires + mini breadboard** | connect things without permanent soldering | Amazon / CEID | ~$10 |
| **USB cable** (USB-C or micro, matches the board) | flash code + power over USB | you probably own one | ~$0 |

**Solder or not?** The MyoWare needs 3 little header pins attached to plug in wires. Two options: (a) buy the **MyoWare 2.0 Link Shield** (~$13, snaps on, *no soldering*), or (b) have **CEID solder a 3-pin header for you** — it's a literal 10-minute job they'll happily teach you. Either is fine.

> **Tip:** before buying anything, walk into **CEID (15 Prospect St)** and ask if you can borrow an Arduino, breadboard, and jumper wires. They often have these, which means you might only need to buy the MyoWare sensors + electrodes.

---

## Step 1 — Set up your computer (~20 min)

1. Download the **Arduino IDE** (free) from arduino.cc → install it.
2. Open it. Go to **Tools → Board → Boards Manager**, search **"Mbed OS Nano"**, and install **"Arduino Mbed OS Nano Boards."** (This teaches your computer how to talk to the Nano 33 BLE Sense.)
3. Plug the Nano into your laptop with the USB cable. Go to **Tools → Board** and pick **Arduino Nano 33 BLE Sense**, then **Tools → Port** and pick the port that appears (it'll have the board's name).
4. Test it works: **File → Examples → 01.Basics → Blink**, click the **Upload** (→) button. If the little light on the board starts blinking, your computer and board are talking. 🎉 That's a real milestone — you've "flashed firmware."

> Stuck? This is the #1 place beginners get stuck (drivers/ports). It's googleable, and CEID or any CS/EE friend can unstick it in 2 minutes.

---

## Step 2 — Read ONE muscle over USB (the afternoon win)

We'll wire one MyoWare and watch your muscle on screen. **No Bluetooth yet.**

**Wiring (3 wires).** Using the breadboard + jumper wires, connect the MyoWare to the Nano:
- MyoWare **`+` (power)** → Nano **`3.3V`** pin
- MyoWare **`−` (ground)** → Nano **`GND`** pin
- MyoWare **`SIG` / `ENV` (signal)** → Nano **`A0`** pin

> Exact pin labels and a photo are in SparkFun's official **"MyoWare 2.0 hookup guide"** — keep it open while you wire. Don't stress the details; it's 3 connections.

**The code.** You don't have to write this yourself — ask me (or Claude Code) for *"a simple Arduino sketch that reads analog pin A0 and prints it to Serial at 115200 baud."* It's ~5 lines. Paste it into the Arduino IDE and click Upload.

**See your muscle.** Open **Tools → Serial Plotter** (set baud to 115200). You'll see a flat-ish line. Now **flex the muscle the sensor is on** — the line should jump up, then drop when you relax. **That's your muscle, live, on your screen.** This is the moment it becomes real.

---

## Step 3 — Place the electrodes properly (matters a lot)

Signal quality lives or dies here:
- **Clean the skin** first (alcohol wipe, let it dry). Sweat/oil/lotion = noise.
- Snap the sensor onto **3 gel electrodes**. Put the **two main electrodes along the muscle belly, in line with the muscle fibers**, a couple cm apart.
- Put the **third (reference) electrode on a bony or neutral spot nearby** (e.g., elbow, kneecap) — somewhere there's not much muscle.
- For testing, start with an easy muscle (biceps or forearm) before moving to pecs/quads.

---

## Step 4 — THE TEST THAT MATTERS (the make-or-break)

Now answer the one question that decides everything: **does the signal stay clean during a real, heavy lift?**

1. Put the sensor on the working muscle (e.g., a pec for bench, a quad for squat).
2. **Unplug your laptop from the wall** (safety rule), keep it next to you with the Serial Plotter open.
3. Do a real working set (~70–80% effort, 5–8 reps).
4. Watch the plot: **each rep should make a clear bump above the resting line**, and you should be able to tell reps apart.

**PASS** = clear, repeatable bumps per rep, not buried in noise. → The thesis holds; keep going.
**STRUGGLE** = bumps lost in jumpy noise → try: re-clean skin, reposition electrodes, tighten contact, and retest. If gel electrodes work but dry ones don't, that's useful data too.

> This is the whole reason you're building this cheaply first. You just answered the scariest question for ~$150 instead of $15k.

---

## Step 5 — Add the second muscle (which side is slacking)

Wire the **second MyoWare** exactly like the first, but signal to **`A1`** (power/ground share the 3.3V/GND rails). Ask for an updated sketch that prints **both A0 and A1**. Put one sensor on each side (left pec + right pec). Now the plotter shows two lines — and you can literally see one side spike higher than the other. **That's your hero feature, working.**

---

## Step 6 — Add motion (where form breaks down)

The Nano 33 BLE Sense **already has a motion sensor inside** — no extra parts. Ask for a sketch that also reads the built-in IMU (the Arduino **"LSM9DS1" or "BMI270" library**, depending on board rev — the IDE's Library Manager has it, and example sketches are built in). Now you're logging muscle + motion together, which is everything features #1–#3 need.

---

## Step 7 — Connect it to your app (later, harder — get help)

Only once the signal is proven: send the data over **Bluetooth** to the EVEN app you already built.
- The board uses the **ArduinoBLE** library to broadcast the data.
- The app reads it by implementing **`BleSensorSource`** (already stubbed in your code) using **react-native-ble-plx** — this requires making an **Expo "dev build"** (a one-time setup, not Expo Go).
- This is the most "engineer-y" step. **Do not do it alone first** — this is exactly where a CS/EE friend or a CEID mentor saves you days. Or have me/Claude Code write both the Arduino BLE sketch and the `BleSensorSource` to match.

Until then, you can demo everything from the laptop + Serial Plotter, which is totally fine for proving it works.

---

## Where to get unstuck (use these — don't suffer alone)

- **CEID (15 Prospect St)** — free tools, soldering help, and people who do this daily. Your home base.
- **A CS/EE classmate or your Tsai CITY network** — 30 minutes of their time skips your hardest blockers.
- **Me / Claude Code** — for *every* piece of code: the read-the-pin sketch, the two-channel version, the IMU version, the Bluetooth version, and the app-side `BleSensorSource`. You describe what you want; we write it.
- **SparkFun's "MyoWare 2.0" hookup guide & Getting Started** — the canonical wiring reference with photos.

---

## The realistic timeline

- **Step 1–2 (signal on screen):** an afternoon to a couple evenings.
- **Step 3–5 (clean signal on a lift + bilateral):** ~1–2 weeks of tinkering.
- **Step 6 (motion):** a day.
- **Step 7 (Bluetooth → app):** a weekend *with help*.

**Do them in order, and stop to celebrate Step 2 and Step 4 — those are the real milestones.** Don't skip ahead to Bluetooth; the signal test is the only thing that matters first.
