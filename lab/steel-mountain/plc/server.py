#!/usr/bin/env python3
"""Steel Mountain lab — HVAC controller (Modbus TCP, unit 1).

Harita:
  holding register 0 : setpoint x10  (220 = 22.0 C)
  holding register 1 : fan mode      (1 = auto)
  coil 0             : fan relay     (1 = on, 0 = off)

This server runs only on the lab network; it does not represent a real device.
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
    print("[plc] listening on Modbus TCP 0.0.0.0:502 (unit 1)", flush=True)
    print("[plc] setpoint=22.0C fan=on", flush=True)
    StartTcpServer(context=build_context(), address=("0.0.0.0", 502))
