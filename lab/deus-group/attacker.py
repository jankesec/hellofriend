#!/usr/bin/env python3
"""Deus Group lab — attacker walkthrough (fsociety's side).

Models the "409 Conflict" heist in phases:

  1. Reconnaissance      — enumerate the Deus Group accounts and phone numbers.
  2. Account takeover    — match each captured phone number to its Cyprus
                           National Bank account (T1078).
  3. Tampered transfer   — forge a payment instruction: new beneficiary, large
                           amount, off-hours timestamp (T1565).
  4. 2FA interception    — read the one-time code the "bank" delivers to the
                           member's phone and replay it (T1111, CWE-294).
  5. Complete the move   — the bank accepts the code (CWE-345) and moves funds.
  6. Access removal      — lock the owners out (T1531).

Education only; operates solely on the local ledger.json and sms/ files.
"""
import sys
from pathlib import Path

from bank import Bank

# Off-hours / holiday: Christmas, 03:14 local — echoing the show's Christmas
# heist and the Bangladesh Bank heist's holiday-weekend delay.
TRANSFER_TS = "2026-12-25T03:14:00Z"


def main() -> int:
    bank = Bank()

    # 1) Reconnaissance + account takeover (T1078): list accounts and phones.
    print("[*] enumerating Cyprus National Bank accounts and phone numbers")
    deus = [a for a in bank.accounts() if not a["new_beneficiary"]]
    beneficiary = next(a for a in bank.accounts() if a["new_beneficiary"])
    for a in deus:
        print(f"    {a['id']:<14} {a['phone']:<16} ${a['balance']:>11,.0f}")

    # 2) Forge tampered payment messages (T1565) and replay the intercepted
    #    2FA codes (T1111 / CWE-294).
    print(f"[*] initiating transfers at {TRANSFER_TS} (off-hours) ...")
    total = 0
    for a in deus:
        amount = a["balance"]
        reference = "deus-redemption"
        # The bank "sends" a code to the member's phone; we read it back.
        otp = bank.send_otp(a["id"], reference)
        bank.transfer(
            a["id"],
            beneficiary["id"],
            amount,
            otp,
            ts=TRANSFER_TS,
            reference=reference,
        )
        total += amount
        print(f"    moved ${amount:>11,.0f}  {a['id']} -> {beneficiary['id']}")

    # 3) Account access removal (T1531): lock the owners out.
    print("[*] removing access for the Deus Group owners")
    for a in deus:
        bank.disable(a["id"])

    print(f"[+] diverted ${total:,.0f} to {beneficiary['id']}")
    print("[+] attack complete — run check.py to verify")
    return 0


if __name__ == "__main__":
    sys.exit(main())
