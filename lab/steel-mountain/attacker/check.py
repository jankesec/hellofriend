#!/usr/bin/env python3
"""Senaryo kontrolü: setpoint 32.0 C ve fan kapalı mı?"""
from pymodbus.client import ModbusTcpClient

TARGET = "plc"
UNIT = 1

client = ModbusTcpClient(TARGET, port=502, timeout=3)
if not client.connect():
    raise SystemExit("[!] plc'ye bağlanılamadı")

regs = client.read_holding_registers(0, 2, slave=UNIT).registers
fan = client.read_coils(0, 1, slave=UNIT).bits[0]
client.close()

setpoint = regs[0] / 10
print(f"[*] setpoint={setpoint:.1f}C fan={'açık' if fan else 'kapalı'}")

if regs[0] == 320 and not fan:
    print("[+] FSOCIETY{setpoint_32_fan_off}")
    raise SystemExit(0)

print("[-] hedefe ulaşılmadı: setpoint 32.0 C ve fan kapalı olmalı")
raise SystemExit(1)
