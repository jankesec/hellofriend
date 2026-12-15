#!/usr/bin/env python3
"""Reference solution: raise the setpoint and turn the fan off.

Educational use only. Talks only to the `plc` target on this lab network.
"""
from pymodbus.client import ModbusTcpClient

TARGET = "plc"
PORT = 502
UNIT = 1
SETPOINT_REG = 0
FAN_COIL = 0
NEW_SETPOINT_X10 = 320  # 32.0 C

client = ModbusTcpClient(TARGET, port=PORT, timeout=3)
if not client.connect():
    raise SystemExit("[!] could not connect to plc")

before = client.read_holding_registers(SETPOINT_REG, 2, slave=UNIT)
print(f"[*] before: setpoint={before.registers[0] / 10:.1f}C fan_mode={before.registers[1]}")

client.write_register(SETPOINT_REG, NEW_SETPOINT_X10, slave=UNIT)
client.write_coil(FAN_COIL, False, slave=UNIT)

after = client.read_holding_registers(SETPOINT_REG, 2, slave=UNIT)
fan = client.read_coils(FAN_COIL, 1, slave=UNIT)
print(f"[*] after:  setpoint={after.registers[0] / 10:.1f}C fan={'on' if fan.bits[0] else 'off'}")
print("[+] write complete")
client.close()
