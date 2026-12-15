---
title: "5/9: the wiper disguised as ransomware"
description: "fsociety encrypts E Corp's records and destroys the keys, making recovery impossible. Why that is a wiper, not ransomware — and the real precedent of NotPetya."
season: 1
episode: "eps1.9_zer0-day.avi"
date: 2026-12-03
tags: ["wiper", "ransomware", "impact", "NotPetya"]
draft: false
verified: true
verifiedDate: "2026-12-03"
attack: ["T1486", "T1490"]
cwe: []
---

**TL;DR** — On 5/9, fsociety encrypts E Corp's financial records and destroys
the encryption keys, leaving the data unrecoverable. That is a **wiper**, not
ransomware: the goal is destruction, not payment. NotPetya showed the same
shape in the real world.

## The scene

The season-one finale, `eps1.9_zer0-day.avi`, executes the attack the whole
season has been building toward: E Corp's data is encrypted, and the recovery
keys are thrown away [1][2]. With its digital records gone, E Corp is reduced
to shipping paper banking records across the country to rebuild by hand [2].
The finale then reveals that the encryption key was not, in fact, destroyed —
a detail that reframes the entire attack [1].

## The reality: wiper vs. ransomware

Ransomware and wipers both encrypt, but their intent is opposite [6]:

| | Ransomware | Wiper |
|---|---|---|
| Goal | Get paid | Destroy data |
| Key | Held, returned for ransom | Deleted or never stored |
| Recovery | Possible after payment | Impossible by design |

Encryption followed by key destruction is functionally a wiper: it denies
access permanently, with no path to recovery. Some real ransomware is a wiper
in disguise — KillDisk demanded a ransom while storing no key at all [6].

## The real precedent: NotPetya (2017)

NotPetya presented as ransomware — it displayed a ransom note — but its design
made decryption impossible, so it was a wiper from the start. It spread through
a compromised accounting-software update and disrupted shipping, logistics, and
healthcare worldwide [5]. The lesson it shares with 5/9: the *impact* is the
point, and encryption is just the delivery mechanism.

## Attack chain

The lab ships a controlled simulation, `lab/zer0-day/wiper.py`:

1. **Stage** — the malware reaches the target's data (in the simulation, a
   directory of "records" you provide).
2. **Encrypt** — each file is encrypted with a random key
   (ATT&CK [T1486], Data Encrypted for Impact).
3. **Destroy the key** — with `--destroy-key`, the key is deleted, making the
   data unrecoverable.
4. **Inhibit recovery** — a real wiper also kills the victim's backups and
   shadow copies (ATT&CK [T1490], Inhibit System Recovery).

```bash
cd lab/zer0-day
mkdir -p records && echo "client data" > records/a.txt
python wiper.py records --destroy-key
```

## Detection

- **Inhibit System Recovery** is a strong signal: shadow-copy and backup
  deletion commands are almost never legitimate. The lab ships a Sigma rule,
  `inhibit-system-recovery.yml`.
- **Bulk encryption** also shows as a burst of high-entropy writes and mass
  file-extension changes in a short window.

## Defense

1. **Backups that survive the incident** — offline, immutable, and tested.
   Recovery is the only real countermeasure to a wiper.
2. **Limit lateral movement** — the same controls that stop a wiper's spread
   (segmentation, least privilege, MFA) are what contain NotPetya-style
   worming.
3. **Restrict recovery commands** — alert on `vssadmin`/`wbadmin`/`bcdedit`
   deletion.
4. **Supply-chain controls** — NotPetya arrived through an update channel;
   verify and stage software distribution.

> The simulation is educational and runs only on files you point it at. Never
> run destructive tooling against systems or data you do not own.

## References

1. "Mr. Robot," S01E10 `eps1.9_zer0-day.avi`, USA Network (aired 2015).
2. "Mr. Robot season finale recap: eps1.9_zer0-day.avi," *Entertainment
   Weekly*. https://ew.com/recap/mr-robot-season-1-finale/ (accessed 2026-12-03)
3. MITRE ATT&CK, "T1486 — Data Encrypted for Impact."
   https://attack.mitre.org/techniques/T1486/ (accessed 2026-12-03)
4. MITRE ATT&CK, "T1490 — Inhibit System Recovery."
   https://attack.mitre.org/techniques/T1490/ (accessed 2026-12-03)
5. Andy Greenberg, "The Untold Story of NotPetya, the Most Devastating
   Cyberattack in History," *Wired*. https://www.wired.com/story/notpetya-cyberattack-ukraine-russia-code-crashed-the-world/ (accessed 2026-12-03)
6. ESET, "What is wiper malware and why is it so dangerous?"
   https://www.eset.com/blog/en/business-topics/prevention-and-awareness/what-is-wiper-malware/ (accessed 2026-12-03)

## Verification

Plot claims sourced to the episode [1] and the EW recap [2]. Technical claims
mapped to ATT&CK [3][4]; the wiper/ransomware distinction and the NotPetya
precedent sourced to ESET [6] and Wired [5]. Verified 2026-12-03.
