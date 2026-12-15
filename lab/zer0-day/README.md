# 5/9 — wiper walkthrough

A controlled simulation of "encrypt + destroy key" mechanics, on a directory
you explicitly target. No containers; run it on scratch files only.

## Objective

Understand why encryption followed by key destruction is a **wiper**, and where
a defender can catch it.

## Steps

```bash
cd lab/zer0-day

# 1) make scratch "records"
mkdir -p records
echo "client data" > records/a.txt
echo "ledger"     > records/b.txt

# 2) encrypt, keeping the key (recoverable)
python wiper.py records
cat records/key.bin >/dev/null && echo "key exists"

# 3) encrypt and destroy the key (unrecoverable)
python wiper.py records --destroy-key
ls records   # key.bin is gone; files are now garbage
```

## What this demonstrates

- With the key retained, decryption is a reverse XOR (recoverable).
- With `--destroy-key`, the data is unrecoverable — the definition of a wiper.
- A real wiper additionally inhibits recovery: it deletes shadow copies and
  backups (ATT&CK T1490).

## Detection

- `detections/inhibit-system-recovery.yml` — Sigma rule for `vssadmin` /
  `wbadmin` / `bcdedit` deletion commands.

## Debrief

1. What is the one control that reliably counters a wiper?
2. Why does "encrypt + delete key" differ from ransomware?
3. Which process-creation events reveal T1490 before data is touched?

## Ethics

Run only on scratch files you create. Never point this at real data.
