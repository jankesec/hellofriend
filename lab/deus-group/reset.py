#!/usr/bin/env python3
"""Deus Group lab — restore the pristine ledger so the lab can be re-run."""
import json
import shutil
import sys
from pathlib import Path

from bank import PRISTINE, HERE, LEDGER_PATH, SMS_DIR, LOG_PATH


def main() -> int:
    LEDGER_PATH.write_text(json.dumps(PRISTINE, indent=2) + "\n")
    if SMS_DIR.exists():
        shutil.rmtree(SMS_DIR)
    if LOG_PATH.exists():
        LOG_PATH.unlink()
    print("[+] ledger, sms/ and payments.log reset to pristine state")
    return 0


if __name__ == "__main__":
    sys.exit(main())
