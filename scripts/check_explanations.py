"""Run offline against the installed L-Town examples. No model calls."""

import json
import os
import urllib.request
from pathlib import Path

KEYS = json.loads(Path(os.environ["LT_KEYS"]).read_text(encoding="utf-8-sig"))


def call(route, body=None):
    request = urllib.request.Request(
        os.environ["LT_API"].rstrip("/") + "/" + route,
        headers={"Authorization": "Bearer " + KEYS["viewer"], "Content-Type": "application/json"},
        data=json.dumps(body).encode() if body else None,
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        return json.load(response)


def test():
    cases = call("examples")
    bypass = next(c for c in cases if c["request_id"] == "bypass")
    leak = next(c for c in cases if c["alert"])
    readings = [e for e in leak["field"] if e["asset"] == "n350"]
    assert [e["pressure_m"] for e in readings] == [12, 17]
    out = []

    def check(c, question, expected, words, at=7200, event=None):
        body = dict(
            revision=c["revision"],
            plan_id=c["plan_id"],
            example=True,
            seconds=at,
            node="n350" if c["alert"] else "n159",
            text=question,
            event_id=event["event_id"] if event else None,
        )
        response = call("cases/" + c["id"] + "/explain", body)
        facts = response["facts"]
        assert response["provider"] == "local"
        assert response["revision"] == c["revision"] and response["plan_id"] == c["plan_id"]
        assert expected in {f["id"] for f in facts}, (question, facts)
        assert all(
            f["source"] in {"frame", "alert", "during", "reject", "measure", "better", "compare"}
            for f in facts
        )
        text = " ".join(f["text"] for f in facts)
        assert all(w in text for w in words), (question, words, text)
        if event == readings[0]:
            assert "17 m" not in text
        out.append({"question": question, "expected": expected, "answer": response})

    for q in ("Vì sao bị loại?", "Đường cấp ngược ở đâu?", "Đóng van nào?", "Cô lập thế nào?"):
        check(bypass, q, "path", ["n162 → p84 → n159 → p123", "V_p123_START"])
    for q in (
        "Vì sao thêm hai thao tác?",
        "So sánh A và B",
        "Mở p84 làm gì?",
        "Phương án nào giữ nước?",
    ):
        check(bypass, q, "cost", ["120 phút", "0 phút", "3 thao tác", "p84"])
    for q in ("Tại sao chưa chốt?", "Kiểm tra lại n350 thế nào?", "Đo lại khi nào?"):
        check(leak, q, "reading0", ["12 m", "15 m", "chưa đạt"], 14400, readings[0])
    check(leak, "Lần đo sau đạt ngưỡng chưa?", "reading1", ["17 m", "04:05"], 14400, readings[1])
    check(bypass, "Mất nước bao lâu?", "period0", ["120 phút"])
    check(leak, "Có bao nhiêu nút mất nước?", "pressure", ["5 điểm"])
    check(leak, "Lúc nào cảnh báo?", "alert", ["01:00"])
    check(leak, "Áp lực trước khi dừng?", "pressure", ["01:55"], 6900)
    check(leak, "Bao nhiêu hộ mất nước?", "coverage", ["Chưa có", "5 điểm"])
    check(leak, "Xác định chính xác vị trí rò?", "alert", ["xác minh"])
    check(bypass, "Tại sao van hỏng?", "missing", ["Chưa đủ"])
    check(leak, "Tương lai có nước không?", "missing", ["Chưa đủ"], 14400, readings[0])
    folder = Path(os.environ["LT_OUT"])
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "explanations.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf8"
    )
    print("Evidence checks passed:", len(out))


if __name__ == "__main__":
    test()
