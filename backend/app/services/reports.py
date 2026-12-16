from base64 import b64encode
import csv
import io
import json
import zlib
from fastapi import HTTPException
from simulation.ltown.config import NETWORK, load, digest, sha
from .workflow import display_time, summary_for


def inputs(store, case):
    service = store.service
    raw = service._network_path(NETWORK).read_bytes()
    valves = load(service._valve_path(NETWORK))
    version = case["versions"]
    if sha(raw) != version["inp_hash"] or digest(valves) != version["valve_version"]:
        raise ValueError("Phiên bản đầu vào đã thay đổi")
    return dict(inp_base64=b64encode(raw).decode(), valves=valves)


def report(store, key, revision):
    with store.transaction() as db:
        case = store.get(db, key)
        if revision != case["revision"]:
            raise HTTPException(409, "Tải lại hồ sơ trước khi xuất")
        history = [json.loads(row[0]) for row in db.execute(
            "SELECT snapshot FROM operation_events WHERE case_id=? AND revision<=? ORDER BY revision",
            (key, revision))]
        replay = store.get(db, case["alert"]["id"], replay=True) if case.get("alert") else None
        summary = summary_for(db, case) if case.get("plan_id") else None
        source = None
        if summary:
            row = db.execute("SELECT frame FROM operation_frames WHERE run_id=? AND phase='inputs'",
                             (case["plan_id"],)).fetchone()
            if row:
                source = json.loads(zlib.decompress(row[0]))
            else:
                try:
                    source = inputs(store, case)
                except (ValueError, FileNotFoundError):
                    pass
    from .outcomes import outcome
    return dict(schema=1, outcome=outcome(case,summary), case=case, history=history, summary=summary, inputs=source, replay=replay,
                assumptions="L-Town · dữ liệu mô phỏng · van giả định · WNTR PDD · SI",
                source="BattLeDIM 2020 · CC BY 4.0 · 10.5281/zenodo.4017659")


def node_csv(store, report):
    summary = report["summary"]
    if not summary:
        raise HTTPException(409, "Chưa có kết quả")
    # StreamingResponse may resume iteration on another worker. Finish SQLite
    # reads before sending headers, retaining only the compressed plan frames.
    with store.transaction() as db:
        rows = db.execute(
            "SELECT seconds,frame FROM operation_frames WHERE run_id=? AND phase='plan' ORDER BY seconds",
            (summary["run_id"],),
        ).fetchall()
    if not rows or [row[0] for row in rows] != summary["times"]:
        raise HTTPException(409, "Thiếu khung mô phỏng. Kiểm tra lại hồ sơ trước khi xuất.")
    return _csv_chunks(report, rows)


def _csv_chunks(report, rows):
    summary = report["summary"]
    case = report["case"]
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["case_id", "run_id", "time_s", "node", "status", "connected", "pressure_m",
                     "requested_m3_s", "delivered_m3_s", "source", "forecast_at", "revision",
                     "forecast_outage_node_min","first_pass_points","measured_points","confirmed_at_node","closed_at","updated_at"])
    metrics=report.get("outcome",{})
    yield "\ufeff" + output.getvalue()
    for seconds, raw in rows:
        forecast_at = display_time(case, seconds)
        output.seek(0)
        output.truncate()
        for node, value in json.loads(zlib.decompress(raw))["nodes"].items():
            writer.writerow([summary["case_id"], summary["run_id"], seconds, node, value["status"],
                             value["connected"], value["pressure_m"], value["requested_m3_s"],
                             value["delivered_m3_s"], report["assumptions"], forecast_at, case["revision"],
                             metrics.get("outage"),metrics.get("first_pass"),metrics.get("measured"),
                             metrics.get("confirmed",{}).get(node),metrics.get("closed_at"),metrics.get("updated_at")])
        yield output.getvalue()
