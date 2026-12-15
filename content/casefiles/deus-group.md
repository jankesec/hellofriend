---
title: "Deus Group: draining the 1% of the 1%"
description: "How fsociety emptied the Deus Group's accounts at Cyprus National Bank — phone numbers matched to accounts, 2FA codes intercepted, funds drained — and the real-world shape of it: account takeover feeding payment fraud, with the Bangladesh Bank SWIFT heist as the canonical precedent."
season: 4
episode: "409 Conflict"
date: 2026-12-03
tags: ["account takeover", "wire fraud", "2FA", "SWIFT", "banking", "social engineering"]
draft: false
verified: true
verifiedDate: "2026-12-03"
attack: ["T1566", "T1078", "T1111", "T1105", "T1565", "T1531"]
cwe: ["CWE-294", "CWE-345"]
---

**TL;DR** — Elliot and Darlene rob the Deus Group — the clandestine cabal of
billionaires who sit above E Corp and the Dark Army — by matching the members'
phone numbers to their bank accounts, intercepting the 2FA codes, and draining
the lot. In the real world that is account takeover feeding payment fraud: the
Bangladesh Bank SWIFT heist moved $81 million out the same door.

## The scene

The Deus Group is the secret club at the top of *Mr. Robot*'s world — the
"1% of the 1%" who, the show argues, quietly run the global economy [3]. Their
wealth sits in accounts at Cyprus National Bank. In "409 Conflict" (season 4,
episode 9), Elliot and Darlene set out to rob all of them at once [1][4][5].

The plan is precise and unglamorous. To move money out of the accounts they
first need every member's phone number, because each number is tied to its
owner's bank account. Elliot and Darlene capture the numbers: the doxxing
fsociety video panics the members into reaching for their phones, and a
cell-tower hack plus a phone-number capture harvests the rest [1][4][5]. Once a
number is matched to an account, initiating a transfer triggers a two-factor
authentication (2FA) code texted to the member's phone; Darlene's script grabs
the codes and completes the transfers before anyone can react [1][4][5].

The attack lands in "410 Gone": the hack is done, and Darlene redistributes the
stolen money into every E-Coin account — "the biggest redistribution of wealth
in the history of mankind" [2][3].

The detail worth noticing: the show's theft is not an exotic exploit. It is
account takeover — legitimate account identifiers (phone numbers) paired with a
second factor (the SMS code) that the attacker can intercept. The vulnerability
is the authentication channel, not the math.

## The reality: account takeover and payment fraud

Three named techniques carry the whole scene.

**Valid accounts (T1078).** The attacker never breaks a cipher. They
authenticate *as the victim*, using identifiers and credentials that are
already valid [1][4]. The Deus Group members' own phone numbers are the handle,
and ATT&CK's "Valid Accounts" documents the pattern: legitimate accounts,
misused [11].

**MFA interception (T1111).** The bank's defense is a one-time code sent
out-of-band. A code sent by SMS or email is only as strong as the channel that
carries it. ATT&CK states it plainly: "It is common for one-time codes to be
sent via out-of-band communications (email, SMS). If the device and/or service
is not secured, then it may be vulnerable to interception" [12]. NIST's
digital-identity guidance restricts SMS/PSTN as a second factor for exactly
this reason — the number can be redirected or the message intercepted [18].

**Payment fraud / data manipulation (T1565).** The point of the access is to
alter the payment instruction — change the beneficiary, the amount, the timing
— so the money moves to the attacker [14]. This is the "impact" step, and the
one a fraud analyst actually sees.

The underlying weaknesses have IDs too. Capturing a one-time code and replaying
it is CWE-294, authentication bypass by capture-replay [16]. The bank's failure
to verify that a payment instruction genuinely came from the account owner is
CWE-345, insufficient verification of data authenticity [17].

## The real precedent: Bangladesh Bank (2016)

The Deus Group heist is fiction, but its real-world shape was demonstrated a
few years before season 4 aired.

In February 2016, attackers reached Bangladesh Bank's SWIFT terminal — the
software a central bank uses to send payment messages over the global SWIFT
network — and issued fraudulent transfer instructions against the bank's
account at the Federal Reserve Bank of New York [6][8]. They attempted nearly
$1 billion and moved about $81 million to accounts in the Philippines and Sri
Lanka before the fraud was caught [7][8][9].

The entry was social engineering: U.S. authorities describe the attackers
compromising the bank's network "via spear phishing emails targeting bank
employees" [9] — phishing, T1566 [10]. The tooling was dropped onto the payment
path: malware that monitored and altered the SWIFT client's transaction records
and deleted confirmation messages to hide the transfers, an instance of ingress
tool transfer, T1105 [6][13]. The money moved because the forged payment
instructions were accepted; the fraud was only found days later, after a
holiday and weekend delayed reconciliation [6][7].

The lesson is identical to the show's: the attackers did not break SWIFT's
cryptography. They obtained valid access and forged the payment message, and
the institution's verification failed to catch it.

## Attack chain

The lab reproduces the chain in an isolated, local simulation — no network:

1. **Reconnaissance** — enumerate the Deus Group accounts and their phone
   numbers (the captured numbers).
2. **Account takeover (T1078)** — match each number to its Cyprus National Bank
   account [11].
3. **Initiate the tampered transfer (T1565)** — a payment instruction with a
   new beneficiary, a large amount, and an off-hours timestamp [14].
4. **Intercept the 2FA code (T1111, CWE-294)** — read the one-time code the
   "bank" delivers, exactly as the show's script grabs the members' codes
   [12][16].
5. **Complete the transfer** — the bank accepts the code (CWE-345) and moves
   the funds [17].
6. **Account access removal (T1531)** — lock the owners out so the theft cannot
   be reversed [15].

```bash
cd lab/deus-group
python3 attacker.py
python3 check.py
```

On success, `check.py` prints `FSOCIETY{deus_funds_diverted}`.

## Detection

The bank should have seen the fraud in its own logs. The lab writes an audit
line per transfer and ships a Sigma rule, `detections/wire-fraud.yml`, that
flags the three signals a forged payment cannot hide:

- **Amount** — an unusually large transfer, above a threshold.
- **New beneficiary** — a beneficiary not on the account's pre-approved list.
- **Off-hours / holiday** — a transfer timestamped outside business hours, or
  against a weekend.

This is precisely where Bangladesh Bank failed: the New York Fed initially
rejected the transfers for missing information, then processed them after
resubmission, and the bank's own reconciliation was delayed by a holiday [7].

## Defense

1. **Verify payment authenticity out-of-band and independently** — a second,
   human channel for high-value transfers (callback verification, dual
   approval) that the attacker's interception cannot satisfy (CWE-345) [17].
2. **Retire SMS/voice as a second factor** — move to phishing-resistant factors
   (hardware keys, passkeys) that cannot be intercepted or relayed [18]. If SMS
   must remain, treat its use as an anomaly in itself.
3. **Payment screening** — amount thresholds, beneficiary allow-lists, and
   off-hours holds, with human review above the threshold.
4. **Reconcile fast, and against a second copy** — Bangladesh Bank's loss was
   compounded by a delayed, single-copy reconciliation that the malware had
   already altered [6].
5. **Detect account access removal (T1531)** — alert on mass credential
   changes, lockouts, and device re-registration [15].

> This material is educational and runs only on the local files in this lab.
> Accessing a real bank or moving real money without authorization is wire
> fraud.

## References

1. "Mr. Robot," S04E09 "409 Conflict," USA Network (aired 2019-12-01).
2. "Mr. Robot," S04E10 "410 Gone," USA Network (aired 2019-12-08).
3. Vikram Murthi, "Mr. Robot Recap: Run Away With Me," *Vulture*.
   https://www.vulture.com/2019/12/mr-robot-recap-season-4-episode-10-gone.html (accessed 2026-12-03)
4. "Mr. Robot Season 4, Episode 9 Recap: Downfall," *The New York Times*.
   https://www.nytimes.com/2019/12/01/arts/television/mr-robot-episode-9-recap.html (accessed 2026-12-03)
5. "Mr. Robot recap: Season 4, episode 9: 'Conflict'," *Entertainment Weekly*.
   https://ew.com/recap/mr-robot-season-4-episode-9/ (accessed 2026-12-03)
6. Jim Finkle, "Bangladesh Bank hackers compromised SWIFT software, warning
   issued," *Reuters*. https://www.reuters.com/article/world/exclusive-bangladesh-bank-hackers-compromised-swift-software-warning-issued-idUSKCN0XM0DW/ (accessed 2026-12-03)
7. "Exclusive: NY Fed first rejected cyber-heist transfers, then moved $81
   million," *Reuters*. https://www.reuters.com/article/us-cyber-heist-bangladesh-idUSKCN0YR0VN/ (accessed 2026-12-03)
8. U.S. Department of Justice, "United States v. Jon Chang Hyok, Kim Il, and
   Park Jin Hyok" (indictment, CR 2:20-cr-00614-DMG).
   https://www.justice.gov/d9/press-releases/attachments/2021/02/17/dprk_hacking_-_indictment_0_0.pdf (accessed 2026-12-03)
9. CISA, "Guidance on the North Korean Cyber Threat" (DPRK Cyber Threat
   Advisory). https://www.cisa.gov/sites/default/files/2020-04/DPRK_Cyber_Threat_Advisory_04152020_S508C.pdf (accessed 2026-12-03)
10. MITRE ATT&CK, "T1566 — Phishing." https://attack.mitre.org/techniques/T1566/ (accessed 2026-12-03)
11. MITRE ATT&CK, "T1078 — Valid Accounts." https://attack.mitre.org/techniques/T1078/ (accessed 2026-12-03)
12. MITRE ATT&CK, "T1111 — Multi-Factor Authentication Interception."
    https://attack.mitre.org/techniques/T1111/ (accessed 2026-12-03)
13. MITRE ATT&CK, "T1105 — Ingress Tool Transfer." https://attack.mitre.org/techniques/T1105/ (accessed 2026-12-03)
14. MITRE ATT&CK, "T1565 — Data Manipulation." https://attack.mitre.org/techniques/T1565/ (accessed 2026-12-03)
15. MITRE ATT&CK, "T1531 — Account Access Removal." https://attack.mitre.org/techniques/T1531/ (accessed 2026-12-03)
16. MITRE CWE, "CWE-294 — Authentication Bypass by Capture-replay."
    https://cwe.mitre.org/data/definitions/294.html (accessed 2026-12-03)
17. MITRE CWE, "CWE-345 — Insufficient Verification of Data Authenticity."
    https://cwe.mitre.org/data/definitions/345.html (accessed 2026-12-03)
18. NIST, "SP 800-63B — Digital Identity Guidelines: Authentication and
    Authenticator Management." https://pages.nist.gov/800-63-4/sp800-63b.html (accessed 2026-12-03)

## Verification

Plot claims checked against the episodes [1][2] and secondary press [3][4][5]:
the Deus Group, Cyprus National Bank, the phone-number-to-account matching, the
2FA-code interception, and the redistribution. Technical claims mapped to
ATT&CK T1566, T1078, T1111, T1105, T1565, T1531 [10][11][12][13][14][15] and
CWE-294, CWE-345 [16][17]. The real-world precedent checked against Reuters
[6][7], the DOJ indictment [8], and the CISA DPRK advisory [9]; the SMS-2FA
restriction against NIST SP 800-63B [18]. Verified 2026-12-03.
