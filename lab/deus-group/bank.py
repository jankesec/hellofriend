#!/usr/bin/env python3
"""Deus Group lab — mock bank (Cyprus National Bank) ledger and wire service.

For education only. Models a bank that clears a wire transfer only when the
instruction carries a valid one-time code (2FA) "delivered" to the account
owner's phone. In this lab the phone is a local file the bank writes under
sms/; the attacker, like Darlene's script in the show, reads the code back out
of that channel and replays it — modelling out-of-band/SMS code interception
(CWE-294) and a payment instruction whose authenticity is only as strong as
that channel (CWE-345).

It is not a real bank, network service, or payment system.
"""
import json
import secrets
from pathlib import Path

HERE = Path(__file__).resolve().parent
LEDGER_PATH = HERE / "ledger.json"
SMS_DIR = HERE / "sms"
LOG_PATH = HERE / "payments.log"
OTP_DIGITS = 6

PRISTINE = {
    "bank": "Cyprus National Bank",
    "currency": "USD",
    "known_beneficiaries": [],
    "accounts": [
        {"id": "deus_zhang", "owner": "Zhang (Whiterose)", "phone": "+1-212-555-0101", "balance": 275000000, "access_enabled": True, "new_beneficiary": False},
        {"id": "deus_price", "owner": "Phillip Price", "phone": "+1-212-555-0102", "balance": 210000000, "access_enabled": True, "new_beneficiary": False},
        {"id": "deus_member_1", "owner": "Deus Member #1", "phone": "+1-212-555-0103", "balance": 140000000, "access_enabled": True, "new_beneficiary": False},
        {"id": "deus_member_2", "owner": "Deus Member #2", "phone": "+1-212-555-0104", "balance": 98000000, "access_enabled": True, "new_beneficiary": False},
        {"id": "deus_member_3", "owner": "Deus Member #3", "phone": "+1-212-555-0105", "balance": 72000000, "access_enabled": True, "new_beneficiary": False},
        {"id": "fsociety_escrow", "owner": "fsociety (attacker beneficiary)", "phone": "+1-917-555-9999", "balance": 0, "access_enabled": True, "new_beneficiary": True},
    ],
}


class Bank:
    """A deliberately simple ledger with a capture-replay-able 2FA layer."""

    def __init__(self, ledger_path=LEDGER_PATH):
        self.ledger_path = Path(ledger_path)
        self.data = json.loads(self.ledger_path.read_text())

    # --- accounts ---
    def accounts(self):
        return self.data["accounts"]

    def account(self, account_id):
        for a in self.accounts():
            if a["id"] == account_id:
                return a
        raise KeyError(f"no such account: {account_id}")

    def account_by_phone(self, phone):
        for a in self.accounts():
            if a["phone"] == phone:
                return a
        raise KeyError(f"no account for phone: {phone}")

    # --- 2FA ---
    def send_otp(self, account_id, reference):
        """Generate a one-time code and 'deliver' it to the owner's phone.

        The phone is a file under sms/ — readable by the attacker, exactly as
        the show's interception lets Darlene read the members' codes.
        """
        acct = self.account(account_id)
        otp = f"{secrets.randbelow(10 ** OTP_DIGITS):0{OTP_DIGITS}d}"
        SMS_DIR.mkdir(exist_ok=True)
        inbox = SMS_DIR / f"{acct['phone']}.txt"
        inbox.write_text(
            f"Cyprus National Bank: transfer auth code is {otp} "
            f"(ref {reference}). Do not share this code.\n"
        )
        return otp

    def check_otp(self, account_id, otp):
        """A transfer is cleared if the supplied code appears in the inbox.

        This is the weak link: the code is verified only against the channel
        the attacker can read (CWE-294), and the instruction's authenticity is
        never independently confirmed (CWE-345).
        """
        acct = self.account(account_id)
        inbox = SMS_DIR / f"{acct['phone']}.txt"
        if not inbox.exists():
            return False
        return bool(otp) and otp in inbox.read_text()

    # --- transfer ---
    def transfer(self, origin_id, beneficiary_id, amount, otp, *, ts, reference):
        origin = self.account(origin_id)
        beneficiary = self.account(beneficiary_id)
        amount = int(amount)
        if not origin["access_enabled"]:
            raise ValueError(f"origin account disabled: {origin_id}")
        if not self.check_otp(origin_id, otp):
            raise ValueError("invalid or missing 2FA code")
        if origin["balance"] < amount:
            raise ValueError("insufficient funds")
        origin["balance"] -= amount
        beneficiary["balance"] += amount
        self._audit(ts, origin_id, beneficiary_id, amount, reference)
        self.save()
        return amount

    def disable(self, account_id):
        """Account access removal (T1531): lock the owner out."""
        self.account(account_id)["access_enabled"] = False
        self.save()

    # --- persistence ---
    def save(self):
        self.ledger_path.write_text(json.dumps(self.data, indent=2) + "\n")

    def _audit(self, ts, origin, beneficiary, amount, reference):
        with LOG_PATH.open("a") as f:
            f.write(json.dumps({
                "ts": ts,
                "origin": origin,
                "beneficiary": beneficiary,
                "amount": amount,
                "currency": "USD",
                "reference": reference,
                "new_beneficiary": self.account(beneficiary).get("new_beneficiary", False),
            }) + "\n")


if __name__ == "__main__":
    # A tiny self-test: only to show the module loads; the lab is driven by
    # attacker.py and check.py.
    print("bank module loaded; drive the lab with attacker.py / check.py")
