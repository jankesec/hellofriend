---
title: "Steel Mountain: Breaking into the climate control"
description: "How fsociety reached a data facility's HVAC system with a Raspberry Pi, and what that attack looks like in the real world: BMS, Modbus, and unauthorized writes."
season: 1
episode: "eps1.4_3xpl0its.wmv"
date: 2026-12-03
tags: ["ICS", "Modbus", "BMS", "HVAC"]
draft: false
verified: true
verifiedDate: "2026-12-03"
attack: ["T0836", "T0846"]
cwe: ["CWE-306"]
---

**TL;DR** — fsociety targets Steel Mountain, E Corp's data-storage facility,
not by attacking the data directly but by reaching the building's climate
control to destroy the tape backups. In the real world that is a
building-automation attack: reach a Modbus or BACnet controller and write to
the register that changes a setpoint.

## The scene

Steel Mountain is the E Corp backup facility where fsociety needs to destroy
magnetic tape backups. Elliot's plan is to splice a Raspberry Pi into the
thermostat's network lines and push it through the wall, then use it to reach
the climate-control system and raise the temperature to destroy the tapes
[1][2][4]. To get inside, he exploits Bill Harper, a Steel Mountain sales
associate, with a pretext — a social-engineering step that, in the episode,
turns out to be the weak point of the whole plan [3].

The detail worth noticing: the show does not present a firewall exploit. It
presents *access*. The Raspberry Pi is the delivery mechanism; the real
vulnerability is that the facility's climate control is reachable and
trusting.

## The reality: building automation

The system the scene gestures at is a Building Management System (BMS) or
Building Automation System (BAS). Hospitals, hotels, offices, and data centers
run them to control HVAC, lighting, and access. They speak industrial
protocols — most commonly **Modbus** and **BACnet**.

Modbus was designed in 1979 for serial links and has no concept of
authentication, encryption, or sessions [5]. Moving it onto TCP did not add
any of those. Anyone who can reach port 502 can read and write the device's
registers.

A typical HVAC controller exposes:

| Register | Kind | Meaning |
|---|---|---|
| Holding register | read/write | setpoint (×10), fan mode |
| Coil | read/write | relay outputs: fan, pump |
| Input register | read-only | temperature, humidity, pressure |

One writable register produces a real physical effect: the room heats, the fan
stops, the pressure rises.

## Attack chain

The lab reproduces the same chain in an isolated network:

1. **Reconnaissance** — connect to the `plc` target on 502/tcp
   (ATT&CK [T0846], Discovery).
2. **Map the registers** — confirm holding register 0 is the setpoint.
3. **Write** — move the setpoint from 22.0 °C to 32.0 °C and cut the fan
   (ATT&CK [T0836], Impair Process Control).
4. **Verify** — read the register and coil back.

```bash
cd lab/steel-mountain
docker compose up -d --build
docker compose exec attacker python /app/attacker/solve.py
docker compose exec attacker python /app/attacker/check.py
```

## Why it matters

Real incidents follow the same shape, and usually need even less access.

- **Oldsmar, Florida (2021):** an attacker reached a water-treatment plant's
  control system through remote-access software and raised the sodium
  hydroxide (lye) dose to a dangerous level before an operator reversed it.
  The advisory describes a control system reached through a gap, not a novel
  protocol exploit [6].
- **Target (2013):** attackers entered through credentials stolen from an HVAC
  contractor, then moved from the vendor's network into Target's [7].

In both cases the story is *access* to an operational system, which is exactly
the weakness the Steel Mountain scene dramatizes.

## Detection

Look in two places:

- **Network:** unexpected write functions on 502/tcp. BMS traffic is mostly
  reads; a burst of writes stands out.
- **Application:** setpoint changes. A building changes its setpoint a handful
  of times a day; a change outside operating hours, or a rapid series of
  changes, should alarm.

The lab ships a Sigma rule for setpoint changes outside the normal band and
Suricata signatures for Modbus write functions, both under `detections/`.

## Defense

1. **Segment** the BMS from the IT network and keep it off the internet.
   Remote access, when required, goes through VPN + MFA + a jump host.
2. **Read-only integration** — monitoring systems never need write access.
   Where writes are unavoidable, restrict the path.
3. **Change control** — approval, an operating-hours window, and alarms for
   setpoint and mode changes.
4. **Inventory** — know which device speaks which protocol and which registers
   are writable. An unknown device is an unauditable device.

> This lab is for authorized, isolated, local use only. Accessing a real
> facility without permission is a crime.

## References

1. Josh Eells, "Mr. Robot: Four of the Show's Best Hacks, Explained," *Rolling
   Stone*. https://www.rollingstone.com/culture/culture-news/mr-robot-four-of-the-shows-best-hacks-explained-180924/ (accessed 2026-12-03)
2. Abigail Tracy, "Hacking the Hacks: 'Mr. Robot' Episode 4 Reality Check,"
   *Forbes*. https://www.forbes.com/sites/abigailtracy/2015/07/15/hacking-the-hacks-mr-robot-episode-four-sam-esmail/ (accessed 2026-12-03)
3. "Mr. Robot Review: 3xpl0its.wmv," *Avast Blog*. https://blog.avast.com/2015/07/23/mr-robot-review-3xpl0its-wmv/ (accessed 2026-12-03)
4. "Mr. Robot," *Starring the Computer*. https://www.starringthecomputer.com/feature.html?f=1238 (accessed 2026-12-03)
5. Modbus Organization, "MODBUS Application Protocol Specification V1.1b3."
   https://modbus.org/docs/Modbus_Application_Protocol_V1_1b3.pdf (accessed 2026-12-03)
6. CISA, "Compromise of U.S. Water Treatment Facility" (AA21-042A).
   https://www.cisa.gov/news-events/cybersecurity-advisories/aa21-042a (accessed 2026-12-03)
7. Brian Krebs, "Target Hackers Broke in Via HVAC Company," *Krebs on
   Security*. https://krebsonsecurity.com/2014/02/target-hackers-broke-in-via-hvac-company/ (accessed 2026-12-03)

## Verification

Plot claims checked against the episode `eps1.4_3xpl0its.wmv` (season 1) and
secondary press [1][2][3]. Technical claims checked against the Modbus
specification [5]. Real-world incidents checked against CISA [6] and Krebs on
Security [7]. Verified 2026-12-03.
