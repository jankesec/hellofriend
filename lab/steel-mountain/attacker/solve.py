#!/usr/bin/env python3
"""Örnek çözüm: setpoint'i yükselt, fanı kapat.

Eğitim amaçlıdır. Yalnızca bu lab ağındaki `plc` hedefini kullanır.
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
    raise SystemExit("[!] plc'ye bağlanılamadı")

before = client.read_holding_registers(SETPOINT_REG, 2, slave=UNIT)
print(f"[*] önce: setpoint={before.registers[0] / 10:.1f}C fan_mod={before.registers[1]}")

client.write_register(SETPOINT_REG, NEW_SETPOINT_X10, slave=UNIT)
client.write_coil(FAN_COIL, False, slave=UNIT)

after = client.read_holding_registers(SETPOINT_REG, 2, slave=UNIT)
fan = client.read_coils(FAN_COIL, 1, slave=UNIT)
print(f"[*] sonra: setpoint={after.registers[0] / 10:.1f}C fan={'açık' if fan.bits[0] else 'kapalı'}")
print("[+] yazma tamam")
client.close()
