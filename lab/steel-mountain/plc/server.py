#!/usr/bin/env python3
"""Steel Mountain lab — HVAC denetleyicisi (Modbus TCP, birim 1).

Harita:
  holding register 0 : setpoint x10  (220 = 22.0 C)
  holding register 1 : fan modu      (1 = otomatik)
  coil 0             : fan rolesi    (1 = açık, 0 = kapalı)

Bu sunucu yalnızca lab ağında çalışır; gerçek bir cihazı temsil etmez.
"""
from pymodbus.datastore import (
    ModbusSequentialDataBlock,
    ModbusServerContext,
    ModbusSlaveContext,
)
from pymodbus.server import StartTcpServer

UNIT_ID = 1
SETPOINT_X10 = 220
FAN_MODE = 1
FAN_COIL = 1


def build_context() -> ModbusServerContext:
    holding = ModbusSequentialDataBlock(0, [SETPOINT_X10, FAN_MODE, 0, 0])
    coils = ModbusSequentialDataBlock(0, [FAN_COIL])
    slave = ModbusSlaveContext(hr=holding, co=coils, zero_mode=True)
    return ModbusServerContext(slaves=slave, single=True)


if __name__ == "__main__":
    print("[plc] Modbus TCP dinleniyor: 0.0.0.0:502 (unit 1)", flush=True)
    print("[plc] setpoint=22.0C fan=acik", flush=True)
    StartTcpServer(context=build_context(), address=("0.0.0.0", 502))
