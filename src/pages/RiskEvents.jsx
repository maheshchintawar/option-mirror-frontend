import { useEffect, useState } from "react";
import client from "../api/client";
import { formatIST } from "../utils/time";

export default function RiskEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    client
      .get("/risk/events", { params: { limit: 50 } })
      .then((res) => setEvents(res.data))
      .finally(() => setLoading(false));
  }, []);

  const typeColors = {
    loss_limit_breach: "var(--loss)",
    margin_scale_down: "var(--status-warn)",
    reconciliation_mismatch_found: "var(--status-warn)",
    reconciliation_correction: "var(--accent)",
  };

  return (
    <div>
      <h2 style={styles.heading}>Risk events</h2>
      {loading ? (
        <p style={styles.muted}>Loading...</p>
      ) : events.length === 0 ? (
        <p style={styles.muted}>No risk events yet — that's a good sign.</p>
      ) : (
        <div style={styles.list}>
          {events.map((e) => (
            <div key={e.id} style={styles.item}>
              <div style={styles.itemHeader}>
                <span style={{ color: typeColors[e.event_type] || "var(--text-secondary)", fontWeight: 600, fontSize: "0.8rem" }}>
                  {e.event_type.replaceAll("_", " ")}
                </span>
                <span style={styles.time} className="mono">
                  {formatIST(e.created_at)}
                </span>
              </div>
              <p style={styles.desc}>{e.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  heading: { marginBottom: "1.25rem" },
  muted: { color: "var(--text-secondary)" },
  list: { display: "flex", flexDirection: "column", gap: "0.6rem" },
  item: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "0.9rem 1.1rem",
  },
  itemHeader: { display: "flex", justifyContent: "space-between", marginBottom: "0.4rem" },
  time: { fontSize: "0.75rem", color: "var(--text-secondary)" },
  desc: { fontSize: "0.85rem", margin: 0 },
};
