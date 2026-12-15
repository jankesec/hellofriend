# femtocell — passive walkthrough

The rogue-femtocell attack, replayed as a *passive* and *observational*
exercise. You do not transmit, you do not build a live BTS, and you never
intercept anyone's traffic. You watch what a real GSM base station broadcasts,
and you learn exactly which fields a rogue one would change.

## Objective

Understand the four tells of an IMSI catcher / rogue base station — unknown
cell, unknown Location Area Code, no neighbors, weak cipher — by decoding the
broadcast channel of a network you are authorized to observe, then by reading
those same fields off captured data.

## Legal note (read first)

Cellular spectrum is licensed. Transmitting on it (running OsmoBTS, YateBTS,
OpenBTS, or a real femtocell) without a license is illegal in most
jurisdictions. Receiving and passively decoding broadcast control channels is
a separate activity with its own rules that vary by country — do it only on
spectrum you have permission to monitor (for example, a lab SDR kit with a
test license, or a closed faraday-box setup). This walkthrough uses passive
reception and offline analysis only. Intercepting other people's traffic is a
crime; do not do it.

## Two paths

- **Path A (recommended, no transmit):** passive capture with `gr-gsm` and a
  cheap RTL-SDR, then decode the broadcast channel and inspect cell identity.
- **Path B (no hardware at all):** read the annotated sample capture below and
  answer the debrief questions — the same analysis, no radio needed.

---

## Path A — passive capture with gr-gsm + RTL-SDR

### Prerequisites

- An RTL-SDR dongle (~USD 25) — receive only.
- GNU Radio + gr-gsm (Osmocom).

```bash
# Debian/Ubuntu: GNU Radio, RTL-SDR driver, and build tools
sudo apt install -y gnuradio gr-osmosdr rtl-sdr git cmake swig

# build gr-gsm from source
git clone https://github.com/osmocom/gr-gsm.git
cd gr-gsm && mkdir build && cd build
cmake .. && make -j"$(nproc)"
sudo make install && sudo ldconfig
```

### 1. Confirm the radio is visible

```bash
rtl_test -t
```

Expected output ends with a report that the device was found, e.g.:

```
Found 1 device(s):
  0:  Realtek, RTL2838UHIDIR, SN: 00000001
...
Sampling at 2048000 S/s.
```

### 2. Find a GSM downlink carrier (ARFCN)

```bash
# scan the GSM band (GSM850 in the Americas, GSM900/GSM1800 elsewhere)
grgsm_scanner -b GSM900
```

Expected output is a list of candidate ARFCNs and their center frequencies,
for example:

```
ARFCN: 25   Freq: 939.4M
ARFCN: 34   Freq: 941.2M
```

### 3. Decode the broadcast channel

Point the decoder at one carrier and watch the System Information messages:

```bash
grgsm_livemon -f 939.4M -g 40
```

Expected output includes decoded System Information blocks. The fields you are
looking for:

```
MCC: 262  MNC: 02   LAC: 1001   Cell ID: 42
SI3: ... Cell Identity: 42 ...
SI2ter/neighbors: ARFCN 34, 40, 51
```

Make a note of four values for the cell you observed:

| Field | Meaning | What a rogue BTS does |
|---|---|---|
| MCC / MNC | country / operator code | spoofs a real operator, or none |
| LAC | Location Area Code | uses a LAC that is unused or reused elsewhere |
| Cell ID | the cell's identity | a value not in the operator's inventory |
| Neighbor list | adjacent cells | advertises none, so the phone never re-selects |
| Cipher mode | A5/0, A5/1, A5/3… | forces A5/0 (none) or A5/1 (broken) |

These four/five columns are the entire detection story: a legitimate cell is in
the inventory, has neighbors, and uses a strong cipher; a catcher is the
inverse [1][2][3].

---

## Path B — no hardware: annotated sample

This is a stylized extract of a GSM System Information Type 3 broadcast, with
the fields a rogue base station would tamper with marked:

```
# LEGITIMATE cell
MCC=262 MNC=02 LAC=1001 CellID=42
Cipher: A5/3
Neighbors: ARFCN 34, 40, 51
```

```
# ROGUE (IMSI catcher / femtocell) — the tells
MCC=262 MNC=02 LAC=9999 CellID=77777   # LAC/CellID not in operator inventory
Cipher: A5/0                            # no encryption at all
Neighbors: (none)                       # keeps the phone pinned to the catcher
```

Compare the two. A phone cannot authenticate the network, so it will attach to
the rogue cell as long as the signal is stronger — the exact mechanism fsociety
relies on [4][5].

---

## Detection

- `detections/imsi-catcher.yml` — Sigma rule flagging cell attaches to unknown
  cells, unknown LACs, no-neighbor cells, and weak-cipher attachments.

### On a device

SnoopSnitch (SRLabs) runs on rooted Qualcomm handsets and scores the same
signals in parallel — rejected location updates, missing authentication, missing
ciphering, absent neighbors — to flag a likely IMSI catcher [2]:

```bash
# build the F-Droid flavor (no SafetyNet), then install the APK
git clone https://github.com/srlabs/snoopsnitch.git
cd SnoopSnitch
export ANDROID_HOME=<your_sdk_dir> NDK_DIR=<your_ndk_dir>
./gradlew assembleNobuildcheck
# install SnoopSnitch/app/build/outputs/apk/*.apk on a rooted Qualcomm device
```

### At city scale

SeaGlass (University of Washington) deploys stationary sensor boxes that watch
for cells that appear out of inventory across a whole city [3]. Your Sigma rule
is the single-sensor version of the same idea.

---

## The transmit path (reference only — do not run)

For completeness, the *active* counterpart of this attack is built from the
same Osmocom ecosystem: **OsmoBTS** (or **YateBTS** / **OpenBTS**) implements a
real GSM base station in software, and **gr-gsm** is its receive-side sibling
[1][6]. iSEC Partners demonstrated the same idea in 2013 by rooting a
commercial Verizon femtocell and using it to intercept and clone [4]. This
walkthrough deliberately stops at passive reception; operating a transmitter is
where the law applies, and it is out of scope here.

## Debrief

1. Why can the phone not tell a rogue femtocell from a real tower?
2. Which single field change — unknown Cell ID, unknown LAC, no neighbors, or
   A5/0 — is the strongest signal that a cell is rogue, and why?
3. How does carrier-side registration/whitelisting defeat the *planted*
   femtocell, and why does iSEC say it must happen inside the carrier network?
4. Why does disabling 2G (or treating a forced downgrade to 2G as an event)
   matter for this attack?

## Ethics

Receiving and decoding cellular broadcasts, and transmitting on licensed
spectrum, are both regulated. This lab is receive-only and observational, for
authorized, isolated use. Never intercept, decrypt, or relay traffic that is
not your own.

## References

1. Osmocom, "gr-gsm." https://github.com/osmocom/gr-gsm
2. SRLabs, "SnoopSnitch." https://opensource.srlabs.de/projects/snoopsnitch
3. Ney et al., "SeaGlass: Enabling City-Wide IMSI-Catcher Detection," UW.
   https://homes.cs.washington.edu/~yoshi/papers/seaglass-imsi-catcher-2017.pdf
4. Ritter, DePerry, Rahimi, "I Can Hear You Now," Black Hat USA 2013.
   https://isecpartners.github.io/femtocell/blackhat/2013/08/19/femtocell-slides.html
5. Brandom, "Mr. Robot Hack Report: rogue femtocell," The Verge.
   https://www.theverge.com/2016/8/3/12371816/mr-robot-hack-report-s2-e4-logic-bomb
6. Osmocom, "OsmoBTS." https://osmocom.org/projects/osmobts/wiki
