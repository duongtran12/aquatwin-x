import React, { useState } from "react";
import { send } from "./common";
import { ArrowUpRight, MessageCircleQuestion } from "lucide-react";

export default function AskCase({
  record,
  option,
  node,
  seconds,
  event,
  t,
  jump,
  pair,
  reference,
}) {
  const [text, type] = useState("");
  const [remote, enable] = useState(false);
  const [response, show] = useState(null);
  const [loading, wait] = useState(false);
  const [error, fail] = useState("");
  const prompts = [
    reference
      ? t("Vì sao thêm hai thao tác?", "Why two extra actions?")
      : pair
        ? t("So sánh A và B", "Compare A and B")
        : t("Áp lực lúc này?", "Current pressure?"),
    event
      ? t("Lần đo đã đạt chưa?", "Did the reading pass?")
      : record.alert
        ? t("Lúc nào cảnh báo?", "When was the alert?")
        : t("Cô lập thế nào?", "How to isolate?"),
    t("Bao nhiêu hộ mất nước?", "How many households?"),
  ];
  async function ask(question) {
    if (loading || !question.trim()) return;
    type(question);
    wait(true);
    fail("");
    show(null);
    try {
      const result = await send("cases/" + record.id + "/explain", {
        revision: record.revision,
        plan_id: option.plan_id,
        pair,
        seconds,
        node,
        event_id: event?.event_id,
        text: question,
        example: !!record.example,
        remote,
        language: t("vi", "en"),
      });
      if (
        result.revision === record.revision &&
        result.plan_id === option.plan_id &&
        result.seconds === seconds
      )
        show(result);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <details className="mh-ask">
      <summary>
        <MessageCircleQuestion />
        {t("Hỏi về đoạn này", "Ask about this case")}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
        }}
      >
        {prompts.map((q) => (
          <button key={q} type="button" disabled={loading} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
        <input
          type="text"
          maxLength={300}
          required
          value={text}
          disabled={loading}
          aria-label={t("Câu hỏi", "Question")}
          placeholder={t("Hỏi về ca này…", "Ask a question…")}
          onChange={(e) => type(e.target.value)}
        />
        {record.example && (
          <label>
            <input
              type="checkbox"
              disabled={loading}
              checked={remote}
              onChange={(e) => enable(e.target.checked)}
            />
            {t("Dùng Gemini nếu được bật", "Use Gemini if enabled")}
          </label>
        )}
        <button className="primary" disabled={loading}>
          {loading ? "…" : t("Hỏi", "Ask")}
        </button>
      </form>
      {error && <div role="alert">{error}</div>}
      {response && (
        <div className="mh-answer">
          <small>
            {response.provider === "gemini"
              ? t("Gemini sắp xếp căn cứ", "Evidence ordered by Gemini")
              : t("Giải thích cục bộ", "Local explanation")}{" "}
            · v{record.revision}
          </small>
          {response.facts.map((f) => (
            <div key={f.id}>
              <p>{f.text}</p>
              <button onClick={() => jump(f)}>
                {t("Mở bằng chứng", "View evidence")}
                <ArrowUpRight />
              </button>
            </div>
          ))}
        </div>
      )}
    </details>
  );
}
