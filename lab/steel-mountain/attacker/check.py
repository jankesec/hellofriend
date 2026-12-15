#!/usr/bin/env python3
"""Scenario check: is the setpoint 32.0 C and the fan off?"""
from pymodbus.client import ModbusTcpClient

TARGET = "plc"
UNIT = 1

client = ModbusTcpClient(TARGET, port=502, timeout=3)
if not client.connect():
    raise SystemExit("[!] could not connect to plc")

regs = client.read_holding_registers(0, 2, slave=UNIT).registers
fan = client.read_coils(0, 1, slave=UNIT).bits[0]
client.close()

setpoint = regs[0] / 10
print(f"[*] setpoint={setpoint:.1f}C fan={'on' if fan else 'off'}")

if regs[0] == 320 and not fan:
    print("[+] FSOCIETY{setpoint_32_fan_off}")
    raise SystemExit(0)

print("[-] target not reached: need setpoint 32.0 C and fan off")
raise SystemExit(1)
