#!/usr/bin/env python3
"""Deus Group lab — verify the heist and print the flag.

Succeeds only when the ledger shows the Deus Group accounts drained and locked
out, with the funds in the fsociety beneficiary account.
"""
import sys
from pathlib import Path

from bank import Bank

FLAG = "FSOCIETY{deus_funds_diverted}"


def main() -> int:
    bank = Bank()
    deus = [a for a in bank.accounts() if not a["new_beneficiary"]]
    beneficiary = next(a for a in bank.accounts() if a["new_beneficiary"])

    drained = all(a["balance"] == 0 for a in deus)
    locked = all(not a["access_enabled"] for a in deus)
    moved = beneficiary["balance"] > 0

    print(f"[*] beneficiary balance: ${beneficiary['balance']:,.0f}")
    print(f"[*] Deus Group drained:  {drained}")
    print(f"[*] owners locked out:   {locked}")

    if drained and locked and moved:
        print(f"[+] {FLAG}")
        return 0

    print("[-] heist incomplete — run attacker.py first")
    return 1


if __name__ == "__main__":
    sys.exit(main())
