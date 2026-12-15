"""Compare a 20:00 exercise with an independent midnight-start 32h calculation."""
from simulation.ltown.config import MAINTENANCE, NETWORK
from simulation.ltown.options import isolate_case
from simulation.ltown.impact import calculate
from simulation.ltown.hydraulics import network, solve


def main():
    from backend.app.services.aquatwin_service import AquaTwinService
    registry = AquaTwinService("real")._valve_registry(NETWORK)
    case = dict(MAINTENANCE, duration=43200, planned_start=3600, planned_end=25200,
                unavailable=[], origin="2026-11-30T20:00:00+07:00")
    assert isolate_case(case, registry)["feasible"]
    summary, frames, _, _ = calculate(case)
    reference_net = network(32 * 3600)
    reference = solve(reference_net)
    assert summary["warmup_s"] == 72000 and len(summary["times"]) == 145
    assert not summary["warnings"]
    for i, t in enumerate(summary["times"]):
        frame = frames["baseline"][i]
        assert frame["time_seconds"] == t
        actual = t + 72000
        assert all(closed == (3600 <= t < 25200) for closed in frames["plan"][i]["valve_closed"].values())
        for node in ["n1","n155","n159","n350"]:
            measured = frame["nodes"][node]
            assert abs(measured["pressure_m"] - reference.node["pressure"].at[actual,node]) < 1e-5
            expected = reference_net.get_node(node).demand_timeseries_list.at(actual)
            assert abs(measured["requested_m3_s"] - expected) < 1e-11
        assert abs(frame["flow_m3_s"]["PUMP_1"] - reference.link["flowrate"].at[actual,"PUMP_1"]) < 1e-10
    print("PASS · 145 frames · pressure, demand at 4 nodes, pump and 2 valve schedules · 21:00–03:00")


if __name__=="__main__":
    main()
