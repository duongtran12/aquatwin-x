import { leakDetectionTime, leakStatusAt, leakTimelineSegments, scenarioLeakPoints } from "../leakTimeline.js";

const hour = (seconds) => `${(Number(seconds) / 3600).toFixed(2)} h`;

function LeakTimeline({ configuration, timeSeconds, selectedLeakId, onSelectLeak, t }) {
  const leaks = scenarioLeakPoints(configuration);
  if (!leaks.length) return null;
  const duration = Number(configuration.duration_seconds);
  return <section className="leak-timeline" aria-label={t("Leak event timeline")}>
    <div className="leak-timeline__heading"><h3>{t("Leak event timeline")}</h3><span>{t("Detection is shared by the scenario; leaks starting later are not assumed detected.")}</span></div>
    <div className="leak-timeline__legend">
      {["pending", "undetected", "detected", "repaired"].map((status) => <span className={`leak-status leak-status--${status}`} key={status}>{t(`Leak status: ${status}`)}</span>)}
    </div>
    <div className="leak-timeline__rows">{leaks.map((leak) => {
      const status = leakStatusAt(leak, configuration, timeSeconds);
      const detectedAt = leakDetectionTime(leak, configuration);
      return <button className={`leak-timeline__row${selectedLeakId === leak.leak_id ? " leak-timeline__row--selected" : ""}`} type="button" key={leak.leak_id} onClick={() => onSelectLeak(leak.leak_id)} aria-pressed={selectedLeakId === leak.leak_id}>
        <span className="leak-timeline__identity"><strong>★ {leak.leak_id}</strong><small>{leak.pipe_id} · {leak.position_percent}%</small></span>
        <span className="leak-timeline__plot">
          <span className="leak-timeline__track">{leakTimelineSegments(leak, configuration).map((segment) => <span className={`leak-timeline__segment leak-timeline__segment--${segment.status}`} key={segment.status} style={{ left: `${segment.left}%`, width: `${segment.width}%` }} />)}
            {duration > 0 && <span className="leak-timeline__cursor" style={{ left: `${Math.min(100, Math.max(0, 100 * Number(timeSeconds) / duration))}%` }} />}
          </span>
          <span className="leak-timeline__events"><small>{t("Started")} {hour(leak.start_time)}</small>{detectedAt != null && <small>{t("Detected")} {hour(detectedAt)}</small>}<small>{t("Repaired")} {hour(leak.repair_time)}</small></span>
        </span>
        <span className={`leak-status leak-status--${status}`}>{t(`Leak status: ${status}`)}</span>
      </button>;
    })}</div>
    <div className="leak-timeline__scale"><span>0 h</span><span>{hour(duration)}</span></div>
  </section>;
}

export default LeakTimeline;
