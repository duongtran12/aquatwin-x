"""Import checks for EPANET networks used by the hydraulic workflow."""

import math
from pathlib import Path
from typing import Any

from simulation.engine.inp_inspector import read_inp_elements


EPANET_FLOW_UNITS = {"CFS", "GPM", "MGD", "IMGD", "AFD", "LPS", "LPM", "MLD", "CMH", "CMD"}
MAX_INTERVALS = 288


def _sections(path: Path) -> dict[str, list[tuple[int, list[str]]]]:
    sections: dict[str, list[tuple[int, list[str]]]] = {}
    current = ""
    for number, raw in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), start=1):
        line = raw.split(";", 1)[0].strip()
        if not line:
            continue
        if line.startswith("["):
            if not line.endswith("]") or len(line) < 3:
                raise ValueError(f"INP line {number}: section header must look like [PIPES].")
            current = line[1:-1].strip().upper()
            sections.setdefault(current, [])
        elif not current:
            raise ValueError(f"INP line {number}: data must follow a [SECTION] header.")
        else:
            sections[current].append((number, line.split()))
    for section in ("JUNCTIONS", "PIPES", "OPTIONS", "TIMES", "END"):
        if section not in sections:
            raise ValueError(f"INP is missing [{section}]. Add this EPANET section and upload again.")
    return sections


def _option(rows: list[tuple[int, list[str]]], name: str) -> str | None:
    for _, fields in rows:
        if len(fields) >= 2 and fields[0].upper() == name:
            return fields[1].upper()
    return None


def _connected_nodes(elements: dict[str, Any]) -> set[str]:
    sources = {node["id"] for node in elements["nodes"] if node["type"] in {"reservoir", "tank"}}
    graph: dict[str, set[str]] = {node["id"]: set() for node in elements["nodes"]}
    for link in elements["links"]:
        a, b = link["source"], link["target"]
        if a not in graph or b not in graph:
            raise ValueError(f"Link {link['id']} references an unknown node ({a}, {b}).")
        graph[a].add(b)
        graph[b].add(a)
    reached = set(sources)
    pending = list(sources)
    while pending:
        for neighbor in graph[pending.pop()]:
            if neighbor not in reached:
                reached.add(neighbor)
                pending.append(neighbor)
    return reached


def validate_imported_inp(path: str | Path) -> dict[str, Any]:
    """Reject unusable INP files before saving; return a compact, persisted report."""
    source = Path(path)
    sections = _sections(source)
    units = _option(sections["OPTIONS"], "UNITS")
    if units not in EPANET_FLOW_UNITS:
        raise ValueError("INP [OPTIONS] must declare a supported UNITS value (for example LPS or GPM).")
    if _option(sections["TIMES"], "DURATION") is None:
        raise ValueError("INP [TIMES] must declare DURATION (for example 24:00).")
    if _option(sections["TIMES"], "HYDRAULIC") is None:
        raise ValueError("INP [TIMES] must declare HYDRAULIC TIMESTEP (for example 1:00).")

    try:
        elements = read_inp_elements(source)
    except (IndexError, KeyError, ValueError) as exc:
        raise ValueError(f"INP node, pipe or coordinate row is malformed: {exc}") from exc
    nodes = elements["nodes"]
    links = elements["links"]
    if len(nodes) < 2 or not any(link["type"] == "pipe" for link in links):
        raise ValueError("INP needs at least two nodes and one pipe.")
    if not any(node["type"] in {"reservoir", "tank"} for node in nodes):
        raise ValueError("INP needs at least one [RESERVOIRS] or [TANKS] water source.")
    if len({node["id"] for node in nodes}) != len(nodes):
        raise ValueError("INP contains duplicate node IDs; each node name must be unique.")
    if len({link["id"] for link in links}) != len(links):
        raise ValueError("INP contains duplicate link IDs; each pipe, pump and valve name must be unique.")
    disconnected = sorted(node["id"] for node in nodes if node["type"] == "junction" and node["id"] not in _connected_nodes(elements))
    if disconnected:
        raise ValueError(f"Junctions are not connected to a reservoir or tank: {', '.join(disconnected[:8])}.")

    coordinates: set[str] = set()
    node_ids = {node["id"] for node in nodes}
    for number, fields in sections.get("COORDINATES", []):
        if len(fields) < 3 or fields[0] not in node_ids:
            raise ValueError(f"INP line {number}: [COORDINATES] needs a known node ID, X and Y.")
        try:
            valid = math.isfinite(float(fields[1])) and math.isfinite(float(fields[2]))
        except ValueError:
            valid = False
        if not valid or fields[0] in coordinates:
            raise ValueError(f"INP line {number}: coordinate values must be finite and each node listed once.")
        coordinates.add(fields[0])
    warnings = []
    missing = sorted(node_ids - coordinates)
    if missing:
        warnings.append("missing_coordinates")

    try:
        import numpy as np
        import wntr
    except ImportError as exc:
        raise RuntimeError("WNTR is required to verify an imported INP network.") from exc
    try:
        network = wntr.network.WaterNetworkModel(str(source))
    except Exception as exc:
        raise ValueError(f"WNTR could not read this INP. Check EPANET section rows and references: {exc}") from exc
    duration = int(network.options.time.duration)
    timestep = int(network.options.time.hydraulic_timestep)
    if duration < 3600 or duration > 7 * 86400:
        raise ValueError("INP [TIMES] DURATION must be between 1 hour and 7 days.")
    if timestep <= 0 or duration % timestep or duration // timestep > MAX_INTERVALS:
        raise ValueError("INP HYDRAULIC TIMESTEP must divide DURATION and create at most 288 intervals.")
    network.options.hydraulic.demand_model = "PDD"
    try:
        results = wntr.sim.WNTRSimulator(network).run_sim()
        if results.error_code is not None:
            raise ValueError(f"hydraulic solver failed with code {results.error_code}")
        pressure = results.node["pressure"]
        flow = results.link["flowrate"]
        if pressure.empty or flow.empty or int(pressure.index[-1]) < duration or not np.isfinite(pressure[network.junction_name_list].to_numpy()).all() or not np.isfinite(flow.to_numpy()).all():
            raise ValueError("hydraulic results contain missing or non-finite pressure/flow values")
    except Exception as exc:
        raise ValueError(f"WNTR could not complete the hydraulic simulation. Check source head, demand and pipe parameters: {exc}") from exc
    return {
        "status": "passed",
        "flow_units": units,
        "display_units": "SI (m, m³/s)",
        "duration_seconds": duration,
        "hydraulic_timestep_seconds": timestep,
        "coordinate_count": len(coordinates),
        "coordinate_complete": not missing,
        "missing_coordinate_count": len(missing),
        "missing_coordinate_ids": missing[:8],
        "source_connected": True,
        "wntr_simulation": "passed",
        "warnings": warnings,
    }
