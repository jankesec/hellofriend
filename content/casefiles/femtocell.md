---
title: "Femtocell: A rogue cell tower in the office"
description: "How fsociety planted a hacked femtocell to intercept every FBI phone on E Corp's 23rd floor, and what that looks like in the real world: rogue base stations, IMSI catchers, and Adversary-in-the-Middle on cellular traffic."
season: 2
episode: "eps2.4_m4ster-s1ave.aes"
date: 2026-12-03
tags: ["femtocell", "IMSI catcher", "Stingray", "GSM", "cellular", "baseband"]
draft: false
verified: true
verifiedDate: "2026-12-03"
attack: ["T1557", "T1040"]
cwe: ["CWE-290", "CWE-306"]
---

**TL;DR**, fsociety reaches the FBI's phones not through the phones at all,
but by planting a hacked femtocell that impersonates a cell tower and
automatically captures every device within range. In the real world that is a
rogue base station, an IMSI catcher, and it works because cellular
authentication was built one-way: the network checks the phone, but the phone
never checks the network.

## The scene

The plan is laid out in Elliot's cold-open monologue. He has Android
zero-days for the FBI's standard-issue phones, and he needs a way to deliver
them: "Step three, load the malware into a femtocell delivery system, my
personal cell tower that will intercept all mobile data… hidden within the
kernel is a logic bomb… should the FBI take an image of the femtocell, all
memory will self-corrupt or explode" [2]. The femtocell, Darlene later
explains to Angela, is a device the phones will join on their own [2][3].

In the next episode Angela, who has been recruited, and given one day of
training by Mobley, carries the gear into E Corp and plants it on the 23rd
floor where the FBI field office sits [3][4]. The drop is more involved than a
USB stick: she plugs a battery backup into a power strip and connects the
femtocell itself to a network switch, while Darlene, in a hotel room across
the street, aims a cantenna at the building and connects over a hidden Wi-Fi
network to pull down everything the femtocell collects [3][4]. The femtocell's
interface, reviewers note, is an OpenWRT-based web UI [3]. Angela only just
finishes the setup, typing an `ssh -l root l413116.e-corp-usa.com` session
from her desk, before Agent DiPierro appears and interrupts her [5].

The detail worth noticing: the show does not present a phone exploit alone.
It presents *the tower*. The phones are never touched; the vulnerability is
that a device can make itself look like the network, and the network's own
phones will trust it.

## The reality: the rogue base station

A femtocell is a low-power cellular base station sold or given to subscribers
to patch coverage dead zones. It plugs into a home or office broadband
connection and builds a tunnel back to the carrier's core network, and to a
phone in range it looks like an ordinary tower [6]. The critical property:
**the phone attaches automatically, with no user indication.** Joining a
femtocell is not like joining a Wi-Fi network, there is no prompt, no choice,
often no icon [2][6].

This is not hypothetical. At Black Hat USA 2013, iSEC Partners' Tom Ritter,
Doug DePerry, and Andrew Rahimi presented "I Can Hear You Now," a live
demonstration of rooting Verizon's consumer femtocell (the Samsung-made
SCS2U01 and SCS-26UC4) and using it to intercept voice, SMS, and data, to run
active man-in-the-middle attacks including SSL stripping, and to clone a
handset without physical access [6]. The femtocell, Ritter noted, is "just a
small Linux computer", rootable, replaceable, and able to do whatever the
attacker needs [2]. The show's technical consultant Kor Adana confirmed the
hack was modeled directly on that presentation [4].

The same idea in GSM networks is called an **IMSI catcher**, a fake base
station that advertises a legitimate-looking cell, collects the permanent
identifiers (IMSI/IMEI), tracks a subscriber, and, in the intercepting
variant, relays calls and SMS in plaintext [7][12]. The root weakness is
architectural: 2G GSM authenticates the subscriber to the network but not the
network to the subscriber, and its A5/1 cipher is long since broken. The phone
cannot tell a real tower from a rogue one, and a catcher can simply decline to
encrypt or authenticate [7][12][13]. This one-way trust is precisely the
spoofing weakness CWE-290 describes; the femtocell that shipped with a root
shell or an unauthenticated management path is the missing-authentication
weakness CWE-306 describes [10][11].

| Layer | Real weakness |
|---|---|
| Radio | Phone cannot authenticate the network; attaches to strongest signal [6][7] |
| Cipher | 2G A5/1 weak; catcher can force A5/0 (no cipher) [7][12] |
| Device | Femtocell is a Linux box; root is achievable, firmware replaceable [6] |
| Management | Unauthenticated or trivially bypassed admin access [6][11] |

## Attack chain

The lab reproduces the same chain, passively and without transmitting, on a
network you are authorized to observe:

1. **Plant the rogue base station**, physical access to the target floor, a
   femtocell or SDR-based BTS on the network [3][4].
2. **Impersonate the tower**, the device advertises a plausible cell; nearby
   phones attach and hand over their traffic automatically (ATT&CK [T1557],
   Adversary-in-the-Middle) [6][8].
3. **Collect the traffic**, intercepted calls, SMS, and data are captured
   (ATT&CK [T1040], Network Sniffing) [9].
4. **Exfiltrate**, in the episode, Darlene pulls the collected data out over
   Wi-Fi from across the street [3][4].

```bash
# passive receive only: never transmit on licensed cellular spectrum
grgsm_scanner -b GSM900          # find a GSM downlink carrier
grgsm_livemon -f 939.4M -g 40    # decode System Information fields
```

No SDR hardware? Path B in `lab/femtocell/README.md` ships an annotated legitimate vs rogue cell sample to read the four tells without a radio.

## Detection

A rogue base station announces itself to a device that knows what a normal
cell looks like. Look for the tells:

- **Unknown cell**, a cell ID or Location Area Code (LAC) that is not in the
  operator's inventory, or a LAC used elsewhere in the country [7][12].
- **Sudden serving-cell change**, the phone is told to re-select to a new,
  stronger cell that did not exist before [7].
- **No neighbors**, a real cell advertises neighbors; a catcher often
  advertises none [7].
- **Weak or absent ciphering**, A5/0 (no encryption) or A5/1 where the
  network normally uses stronger ciphers [7][12].

The open-source SnoopSnitch app scores exactly these signals in parallel on
rooted Qualcomm handsets and flags likely IMSI catchers [7]. SeaGlass, from
the University of Washington, scales the same idea into a city-wide network of
sensor boxes that watch for anomalous cells from the ground [12]. The lab
ships a Sigma rule that flags cell attaches to unknown cells, unknown LACs,
no-neighbor cells, and weak-cipher attachments.

## Defense

1. **Registration / whitelisting**, require a femtocell to be registered to
   specific subscribers and enforce the check inside the carrier network, not
   on the box an attacker physically holds. This is the mitigation iSEC
   recommended to carriers in 2013 [6].
2. **Prefer networks with mutual authentication**, UMTS (3G) and LTE (4G)
   authenticate the network to the phone; disable 2G or treat forced
   downgrade to 2G as an event [12][13].
3. **Detect on the device**, SnoopSnitch (and similar apps) on capable
   handsets warn when the radio layer behaves like a catcher [7][13].
4. **Monitor the network side**, carriers and large enterprises can watch
   network telemetry for cells that appear out of inventory, which is the
   SeaGlass model [12].

> This lab is for authorized, isolated, local use only. Transmitting on
> licensed cellular spectrum, running a real femtocell or BTS, requires a
> license, and intercepting other people's traffic is a crime. The walkthrough
> below is passive and observational.

## References

1. "Eps2.4_m4ster-s1ave.aes," *Wikipedia* (Season 2, Episode 6, aired
   2016-08-10). https://en.wikipedia.org/wiki/Eps2.4_m4ster-s1ave.aes (accessed 2026-12-03)
2. Russell Brandom, "The Mr. Robot Hack Report: Hacking Android phones with a
   rogue femtocell," *The Verge*. https://www.theverge.com/2016/8/3/12371816/mr-robot-hack-report-s2-e4-logic-bomb (accessed 2026-12-03)
3. Russell Brandom, "The Mr. Robot Hack Report: Cantennas and dirty USB
   drives," *The Verge*. https://www.theverge.com/2016/8/10/12432630/mr-robot-hack-report-s2e4-master-slave (accessed 2026-12-03)
4. Matthew Giles, "How Mr. Robot's Most Complicated Hack Yet Came Together,"
   *Vulture*. https://www.vulture.com/2016/08/mr-robot-biggest-hack-yet-how-it-came-together.html (accessed 2026-12-03)
5. "Mr. Robot review: eps2.4_m4ster-s1ave.aes," *Avast Blog*.
   https://blog.avast.com/mr.-robot-review-eps2.4_m4ster-s1ave.aes (accessed 2026-12-03)
6. Tom Ritter, Doug DePerry, Andrew Rahimi, "I Can Hear You Now: Traffic
   Interception and Remote Mobile Phone Cloning with a Compromised CDMA
   Femtocell," Black Hat USA 2013 / iSEC Partners.
   https://isecpartners.github.io/femtocell/blackhat/2013/08/19/femtocell-slides.html (accessed 2026-12-03)
7. SRLabs, "SnoopSnitch." https://opensource.srlabs.de/projects/snoopsnitch (accessed 2026-12-03)
8. MITRE ATT&CK, "T1557 Adversary-in-the-Middle."
   https://attack.mitre.org/techniques/T1557/ (accessed 2026-12-03)
9. MITRE ATT&CK, "T1040 Network Sniffing."
   https://attack.mitre.org/techniques/T1040/ (accessed 2026-12-03)
10. MITRE CWE, "CWE-290 Authentication Bypass by Spoofing."
    https://cwe.mitre.org/data/definitions/290.html (accessed 2026-12-03)
11. MITRE CWE, "CWE-306 Missing Authentication for Critical Function."
    https://cwe.mitre.org/data/definitions/306.html (accessed 2026-12-03)
12. Peter Ney, Ian Smith, Gabriel Cadamuro, Tadayoshi Kohno, "SeaGlass:
    Enabling City-Wide IMSI-Catcher Detection," University of Washington.
    https://homes.cs.washington.edu/~yoshi/papers/seaglass-imsi-catcher-2017.pdf (accessed 2026-12-03)
13. Ravishankar Borgaonkar et al., "White-Stingray: Evaluating IMSI Catchers
    Detection Applications," USENIX WOOT 2017.
    https://www.usenix.org/system/files/conference/woot17/woot17-paper-park.pdf (accessed 2026-12-03)
14. Osmocom, "gr-gsm." https://github.com/osmocom/gr-gsm (accessed 2026-12-03)

## Verification

Plot claims checked against the episodes `eps2.3_logic_b0mb.hc` (Season 2,
Episode 5) and `eps2.4_m4ster-s1ave.aes` (Season 2, Episode 6), with the
episode identification and air dates confirmed against Wikipedia [1] and
secondary press [2][3][4][5]. Technical claims checked against the iSEC
Partners Black Hat 2013 femtocell research [6], SnoopSnitch [7], and the
SeaGlass and White-Stingray papers [12][13]. ATT&CK and CWE mappings checked
against MITRE [8][9][10][11]. Verified 2026-12-03.
