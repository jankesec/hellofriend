# Deus Group lab

An isolated, self-contained simulation of the "409 Conflict" heist: account
takeover and payment fraud against a mock bank ledger. No containers, no
network — everything runs on the local files in this directory.

```
attacker ──►  Cyprus National Bank (ledger.json + sms/ OTP inbox)
  (attacker.py)          (bank.py: transfer clears only with a valid OTP)
```

## Objective

Drain every Deus Group account into the fsociety beneficiary account and lock
the owners out, by intercepting the bank's 2FA codes — then verify.

## Map

| File | Role |
|---|---|
| `ledger.json` | the bank ledger: Deus Group accounts + the attacker's beneficiary |
| `bank.py` | the "bank": clears transfers only with a valid 2FA code; writes an audit line per transfer |
| `attacker.py` | fsociety: enumerates, forges transfers, replays intercepted codes, removes access |
| `check.py` | verifies the heist and prints the flag |
| `reset.py` | restores the pristine ledger for a re-run |
| `payments.log` | audit trail (the defender's view) |
| `detections/wire-fraud.yml` | Sigma rule for anomalous payment messages |

## Steps

```bash
cd lab/deus-group

# 1) perform the attack
python3 attacker.py

# 2) verify — prints the flag on success
python3 check.py

# 3) (optional) reset for another run
python3 reset.py
```

On success `check.py` prints `FSOCIETY{deus_funds_diverted}`.

## What this demonstrates

- The bank's only check on a transfer is a one-time code "delivered" to the
  account owner's phone — a file the attacker can read, just as the show's
  interception lets Darlene read the members' 2FA codes (**T1111**, CWE-294).
- The forged payment instruction changes the beneficiary, the amount, and the
  timing (off-hours, Christmas) — **T1565** data manipulation.
- The funds move because the bank never independently verifies the instruction
  came from the owner — CWE-345.
- The attacker finishes by locking the owners out — **T1531** account access
  removal.

Inspect `payments.log` after a run: every line is a transfer a defender could
have screened. The Sigma rule in `detections/` flags exactly the signals a
forged payment cannot hide (high value, new beneficiary, off-hours).

## Detection

- `detections/wire-fraud.yml` — Sigma rule for anomalous wire transfers.

## Debrief

1. Which single defense defeats the interception in step 4 — and why is it
   *not* a stronger password?
2. What does the off-hours / holiday timestamp tell a fraud analyst that the
   amount alone does not?
3. Why did Bangladesh Bank's delayed reconciliation make the loss worse?
4. Which log field would have exposed the fraud even before the money moved?

## Ethics

Run this lab only on your own machine and the local files it ships. Moving real
money, or accessing a real bank, without authorization is wire fraud.
