# hello, friend — manual walkthrough

The pilot's opening move, replayed as a *documented* exercise. No containers,
no wireless card against a real target — the capture step is yours to do only
on a network you own.

## Objective

Follow the three steps Elliot stacks in the opening: **OSINT → weak Wi-Fi →
pretext**, and understand where each can be detected or prevented.

## Prerequisites

- `aircrack-ng` (Debian/Ubuntu: `sudo apt install aircrack-ng`)
- A WPA2 capture of your *own* network, or a lab-provided one
- `wordlist.txt` from this directory

## Steps

### 1. OSINT (ATT&CK T1593)

Identify the network and its owner from what is public. In the episode the
SSID — "Playdohs Boys" — ties the network to the shop and its operator. Note
what an SSID alone can reveal: naming conventions, the owner, the business.

### 2. Capture the handshake

On your own network only:

```bash
# put the adapter in monitor mode, then capture a 4-way handshake
sudo airmon-ng start wlan0
sudo airodump-ng wlan0mon
# deauthenticate a client to force a re-handshake
sudo aireplay-ng -0 5 -a <BSSID> wlan0mon
```

### 3. Crack the passphrase (CWE-521)

```bash
aircrack-ng -w wordlist.txt capture-01.cap
```

A weak passphrase in the wordlist falls in seconds; a high-entropy one does not.

### 4. Pretext (ATT&CK T1656)

The final step is human: use the gathered context to lower a target's defenses.
Describe — on paper — a pretext that would work against the network's owner,
then list the second-channel check that would have defeated it.

## Detection

- `detections/wifi-auth-failures.yml` — Sigma rule for a burst of
  authentication failures (the signature of a brute-force or deauth-assisted
  attempt).

## Debrief

1. What does the SSID alone reveal about the target?
2. Why does WPA2-PSK strength reduce to passphrase strength?
3. Which single control — WPA3, a long passphrase, or disabling WPS — would
   have stopped step 3?
4. How would a defender detect the deauthentication step?

## Ethics

Cracking a network you do not own is a crime. Capture and crack only your own
network, in your own lab.
