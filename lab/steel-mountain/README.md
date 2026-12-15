# Steel Mountain lab

An isolated building-automation scenario in two containers.

```
attacker  ── 502/tcp ──►  plc
   (Python)                (Modbus TCP, unit 1)
```

The network is `internal: true`; containers have no internet egress.

## Objective

Raise the setpoint from **22.0 °C → 32.0 °C** and cut the fan, then verify.

## Map

| Address | Kind | Meaning |
|---|---|---|
| HR 0 | holding register | setpoint ×10 (220 = 22.0 °C) |
| HR 1 | holding register | fan mode (1 = auto) |
| CO 0 | coil | fan relay (1 = on) |

## Steps

```bash
docker compose up -d --build

# enter the attacker container
docker compose exec attacker bash

# inside, read the registers:
python -c "from pymodbus.client import ModbusTcpClient as C; c=C('plc'); c.connect(); print(c.read_holding_registers(0,2,slave=1).registers)"

# sample solution
python /app/attacker/solve.py

# verify
python /app/attacker/check.py
```

On success it prints `FSOCIETY{setpoint_32_fan_off}`.

## Detection

- `detections/hvac-setpoint-change.yml` — Sigma rule for BAS audit logs.
- `detections/modbus-write.rules` — Suricata signatures for 502/tcp writes.

## Debrief

1. Which log source would show the setpoint change first?
2. Would segmenting the BMS from IT have prevented this entirely?
3. Is there another way to produce the same effect without physical access?
4. How does a read-only integration reduce the risk?

## Teardown

```bash
docker compose down
```

## Ethics

Run this lab only on your own machine and network. Accessing a real building
or device without permission is a crime.
