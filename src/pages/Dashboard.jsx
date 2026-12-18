import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import client from "../api/client";
import { formatIST } from "../utils/time";

function daysAgoISO(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function Dashboard() {
  const { summary } = useOutletContext();
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState(null);
  const [positions, setPositions] = useState(null);

  const DEFAULT_PRESET = "3d";
  const [fromDate, setFromDate] = useState(() => daysAgoISO(2));
  const [toDate, setToDate] = useState("");
  const [activePreset, setActivePreset] = useState(DEFAULT_PRESET);

  useEffect(() => {
    loadTrades();
    loadPositions();
    const id = setInterval(() => {
      loadTrades();
      loadPositions();
    }, 10000);
    return () => clearInterval(id);
  }, []);

  async function loadTrades(customFrom, customTo) {
    try {
      const params = { limit: 50 };
      const f = customFrom !== undefined ? customFrom : fromDate;
      const t = customTo !== undefined ? customTo : toDate;
      if (f) params.from_date = f;
      if (t) params.to_date = t;
      const res = await client.get("/trades", { params });
      setTrades(res.data);
    } catch {
      // keep showing last-known trades on a transient failure
    } finally {
      setLoading(false);
    }
  }

  async function loadPositions() {
    try {
      const res = await client.get("/dashboard/positions");
      setPositions(res.data);
    } catch {
      // keep showing last-known positions on a transient failure
    }
  }

  function applyDateFilter(e) {
    e.preventDefault();
    setActivePreset(null);
    loadTrades(fromDate, toDate);
  }

  function clearDateFilter() {
    applyPreset(DEFAULT_PRESET);
  }

  function applyPreset(key) {
    setActivePreset(key);
    let f = "";
    const t = "";
    if (key === "3d") f = daysAgoISO(2);
    else if (key === "7d") f = daysAgoISO(6);
    else if (key === "30d") f = daysAgoISO(29);
    else if (key === "all") f = "";
    setFromDate(f);
    setToDate(t);
    loadTrades(f, t);
  }

  async function toggleSync() {
    if (!summary) return;
    setActionMsg(null);
    try {
      await client.put("/settings", { sync_enabled: !summary.sync_enabled });
      setActionMsg(summary.sync_enabled ? "Sync paused." : "Sync resumed — catching up now.");
    } catch (err) {
      setActionMsg(err.response?.data?.detail || "Couldn't update sync.");
    }
  }

  return (
    <div>
      <h2 style={styles.heading}>Dashboard</h2>

      <div style={styles.cardRow}>
        <SummaryCard label="Trades today" value={summary?.today_total ?? "—"} />
        <SummaryCard label="Copied" value={summary?.today_copied ?? "—"} accent="var(--gain)" />
        <SummaryCard label="Failed" value={summary?.today_failed ?? "—"} accent={summary?.today_failed ? "var(--loss)" : undefined} />
        <SummaryCard label="Skipped" value={summary?.today_skipped ?? "—"} accent={summary?.today_skipped ? "var(--status-warn)" : undefined} />
        <SummaryCard label="Corrections" value={summary?.today_corrections ?? "—"} />
        <SummaryCard label="This week" value={summary?.week_total ?? "—"} />
        <SummaryCard label="This month" value={summary?.month_total ?? "—"} />
      </div>

      <div style={styles.controlsRow}>
        <button onClick={toggleSync} style={styles.syncButton}>
          {summary?.sync_enabled ? "Pause sync" : "Resume sync"}
        </button>
        {summary?.current_scale_multiplier < 1 && (
          <span style={styles.scaleWarning}>
            Quantities currently scaled to {(summary.current_scale_multiplier * 100).toFixed(0)}% after a margin
            shortfall — reset in Settings once resolved.
          </span>
        )}
        {actionMsg && <span style={styles.actionMsg}>{actionMsg}</span>}
      </div>

      <PendingConfirmations />

      <h3 style={styles.subheading}>Live P&amp;L &amp; positions</h3>
      <div style={styles.pnlRow}>
        <PnlPanel title="HUF Account (source)" data={positions?.source} />
        <PnlPanel title="Aai's Account (destination)" data={positions?.destination} />
      </div>

      <h3 style={styles.subheading}>Trade history</h3>
      <div style={styles.presetRow}>
        <PresetButton label="Last 3 days" active={activePreset === "3d"} onClick={() => applyPreset("3d")} />
        <PresetButton label="Last 7 days" active={activePreset === "7d"} onClick={() => applyPreset("7d")} />
        <PresetButton label="Last 30 days" active={activePreset === "30d"} onClick={() => applyPreset("30d")} />
        <PresetButton label="All" active={activePreset === "all"} onClick={() => applyPreset("all")} />
      </div>
      <form onSubmit={applyDateFilter} style={styles.dateForm}>
        <label style={styles.dateLabel}>
          From
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} style={styles.dateInput} />
        </label>
        <label style={styles.dateLabel}>
          To
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} style={styles.dateInput} />
        </label>
        <button type="submit" style={styles.smallButton}>
          Apply custom range
        </button>
        {activePreset !== DEFAULT_PRESET && (
          <button type="button" onClick={clearDateFilter} style={styles.smallButtonGhost}>
            Reset to default (last 3 days)
          </button>
        )}
      </form>

      {loading ? (
        <p style={styles.muted}>Loading...</p>
      ) : trades.length === 0 ? (
        <p style={styles.muted}>No trades in this range yet.</p>
      ) : (
        <table style={styles.table}>
          <thead>
            <tr>
              <Th>Time</Th>
              <Th>Symbol</Th>
              <Th>Side</Th>
              <Th align="right">Source qty</Th>
              <Th align="right">Mirrored qty</Th>
              <Th align="right">% of A used</Th>
              <Th align="right">Price</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <tr key={t.id}>
                <Td className="mono">{formatIST(t.created_at)}</Td>
                <Td>
                  {t.trading_symbol}
                  {t.is_correction && <span style={styles.correctionTag}>correction</span>}
                </Td>
                <Td>{t.transaction_type}</Td>
                <Td align="right" className="mono">{t.source_fill_qty}</Td>
                <Td
                  align="right"
                  className="mono"
                  title={t.mirrored_qty === 0 && t.raw_calculated_qty != null ? `Would have been ${t.raw_calculated_qty.toFixed(2)} units before rounding to a whole lot` : undefined}
                >
                  {t.mirrored_qty}
                  {t.mirrored_qty === 0 && t.raw_calculated_qty != null && t.raw_calculated_qty > 0 && (
                    <span style={styles.rawQtyHint}> ({t.raw_calculated_qty.toFixed(1)})</span>
                  )}
                </Td>
                <Td
                  align="right"
                  className="mono"
                  title={`${(t.ratio_used * 100).toFixed(2)}% of A's ${t.transaction_type === "SELL" ? "sell-side (margin)" : "buy-side (premium)"} capital`}
                >
                  {(t.ratio_used * 100).toFixed(1)}%
                </Td>
                <Td align="right" className="mono">{t.price != null ? t.price.toFixed(2) : "—"}</Td>
                <Td>
                  <StatusBadge status={t.status} />
                  {t.status === "failed" && t.error_message && (
                    <div style={styles.errorReason}>{t.error_message}</div>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <MirroredPnlButton />
    </div>
  );
}

function PresetButton({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={active ? styles.presetButtonActive : styles.presetButton}
    >
      {label}
    </button>
  );
}

function PnlPanel({ title, data }) {
  const pnl = data?.total_pnl ?? 0;
  const pnlColor = pnl > 0 ? "var(--gain)" : pnl < 0 ? "var(--loss)" : "var(--text-primary)";
  const hasTotalPnl = data?.today_total_pnl != null;
  const totalPnl = data?.today_total_pnl ?? 0;
  const totalPnlColor = totalPnl > 0 ? "var(--gain)" : totalPnl < 0 ? "var(--loss)" : "var(--text-primary)";

  return (
    <div style={styles.pnlPanel}>
      <div style={styles.pnlHeader}>
        <span style={styles.pnlTitle}>{title}</span>
        {hasTotalPnl ? (
          <div style={styles.pnlDualValue}>
            <span style={{ ...styles.pnlValue, color: totalPnlColor }} className="mono" title="Open positions + today's realized P&L from anything already closed">
              ₹{totalPnl.toFixed(2)}
            </span>
            <span style={styles.pnlSubValue} className="mono">
              open: <span style={{ color: pnlColor }}>₹{pnl.toFixed(2)}</span>
            </span>
          </div>
        ) : (
          <span style={{ ...styles.pnlValue, color: pnlColor }} className="mono">
            {data ? `₹${pnl.toFixed(2)}` : "—"}
          </span>
        )}
      </div>

      {data?.error ? (
        <p style={styles.pnlError}>{data.error}</p>
      ) : data?.positions?.length ? (
        <table style={styles.miniTable}>
          <thead>
            <tr>
              <th style={styles.miniTh}>Symbol</th>
              <th style={styles.miniTh}>Qty</th>
              <th style={{ ...styles.miniTh, textAlign: "right" }}>Realized</th>
              <th style={{ ...styles.miniTh, textAlign: "right" }}>Unrealized</th>
              <th style={{ ...styles.miniTh, textAlign: "right" }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {data.positions.map((p) => (
              <tr key={p.trading_symbol}>
                <td style={styles.miniTd}>{p.trading_symbol}</td>
                <td style={styles.miniTd} className="mono">{p.quantity}</td>
                <td style={{ ...styles.miniTd, textAlign: "right", color: "var(--text-secondary)" }} className="mono">
                  {p.realised_pnl.toFixed(2)}
                </td>
                <td
                  style={{ ...styles.miniTd, textAlign: "right", color: p.unrealized_pnl >= 0 ? "var(--gain)" : "var(--loss)" }}
                  className="mono"
                >
                  {p.unrealized_pnl.toFixed(2)}
                </td>
                <td
                  style={{ ...styles.miniTd, textAlign: "right", fontWeight: 600, color: p.pnl >= 0 ? "var(--gain)" : "var(--loss)" }}
                  className="mono"
                >
                  {p.pnl.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p style={styles.muted}>No open positions.</p>
      )}
    </div>
  );
}

function SummaryCard({ label, value, accent }) {
  return (
    <div style={styles.card}>
      <div style={styles.cardLabel}>{label}</div>
      <div style={{ ...styles.cardValue, color: accent || "var(--text-primary)" }} className="mono">
        {value}
      </div>
    </div>
  );
}

function Th({ children, align }) {
  return <th style={{ ...styles.th, textAlign: align || "left" }}>{children}</th>;
}

function Td({ children, align, className }) {
  return (
    <td style={{ ...styles.td, textAlign: align || "left" }} className={className}>
      {children}
    </td>
  );
}

function MirroredPnlButton() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(false);

  async function calculate() {
    setLoading(true);
    setError(null);
    try {
      const res = await client.post("/trades/mirrored-pnl");
      setResult(res.data);
      setExpanded(true);
    } catch (err) {
      setError(err.response?.data?.detail || "Couldn't calculate.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.mirroredPnlBox}>
      <div style={styles.mirroredPnlHeader}>
        <div>
          <h4 style={{ margin: 0 }}>Mirrored trades P&amp;L</h4>
          <p style={styles.muted}>
            Realized P&amp;L from only what this app auto-placed on B (excludes Manual mode trades, and anything
            still open). Fetches B's real fill prices, so this can take a moment.
          </p>
        </div>
        <button style={styles.calcButton} onClick={calculate} disabled={loading}>
          {loading ? "Calculating..." : "Calculate"}
        </button>
      </div>

      {error && <p style={{ color: "var(--loss)", fontSize: "0.85rem" }}>{error}</p>}

      {result && expanded && (
        <div>
          <div style={styles.mirroredPnlTotal}>
            <span style={styles.healthLabel}>Total realized P&amp;L</span>
            <span
              className="mono"
              style={{
                fontSize: "1.3rem",
                fontWeight: 700,
                color: result.total_realized_pnl > 0 ? "var(--gain)" : result.total_realized_pnl < 0 ? "var(--loss)" : "var(--text-primary)",
              }}
            >
              ₹{result.total_realized_pnl.toFixed(2)}
            </span>
          </div>

          {result.fetch_failures.length > 0 && (
            <p style={{ fontSize: "0.78rem", color: "var(--status-warn)" }}>
              ⚠ Couldn't fetch B's real fill price for {result.fetch_failures.length} trade(s) -- excluded from the
              total: {result.fetch_failures.join(", ")}
            </p>
          )}

          {result.by_symbol.length > 0 && (
            <table style={styles.miniTable}>
              <thead>
                <tr>
                  <th style={styles.miniTh}>Symbol</th>
                  <th style={{ ...styles.miniTh, textAlign: "right" }}>Realized</th>
                  <th style={{ ...styles.miniTh, textAlign: "right" }}>Still open (qty)</th>
                  <th style={{ ...styles.miniTh, textAlign: "right" }}>Trades</th>
                </tr>
              </thead>
              <tbody>
                {result.by_symbol.map((s) => (
                  <tr key={s.trading_symbol}>
                    <td style={styles.miniTd}>{s.trading_symbol}</td>
                    <td style={{ ...styles.miniTd, textAlign: "right", color: s.realized_pnl > 0 ? "var(--gain)" : s.realized_pnl < 0 ? "var(--loss)" : undefined }} className="mono">
                      ₹{s.realized_pnl.toFixed(2)}
                    </td>
                    <td style={{ ...styles.miniTd, textAlign: "right" }} className="mono">{s.still_open_qty || "-"}</td>
                    <td style={{ ...styles.miniTd, textAlign: "right" }} className="mono">{s.trade_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

function PendingConfirmations() {
  const [pending, setPending] = useState([]);
  const [busy, setBusy] = useState(null);
  const [skippingAll, setSkippingAll] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    load();
    const id = setInterval(load, 8000);
    return () => clearInterval(id);
  }, []);

  async function load() {
    try {
      const res = await client.get("/trades", { params: { status_filter: "pending_confirmation", limit: 50 } });
      setPending(res.data);
    } catch {
      // keep last-known list on a transient failure
    }
  }

  async function confirm(id) {
    setBusy(id);
    setMsg(null);
    try {
      await client.post(`/trades/${id}/confirm`);
      setMsg(null);
      load();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't confirm.");
    } finally {
      setBusy(null);
    }
  }

  async function cancel(id) {
    setBusy(id);
    setMsg(null);
    try {
      await client.post(`/trades/${id}/cancel-pending`);
      load();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't cancel.");
    } finally {
      setBusy(null);
    }
  }

  async function skipAll() {
    const count = pending.length;
    if (count === 0) return;
    const ok = window.confirm(
      `Skip all ${count} pending trade(s)? This can't be undone -- none of these will be placed on B, and their sizing will be excluded from future calculations.`
    );
    if (!ok) return;

    setSkippingAll(true);
    setMsg(null);
    const failures = [];
    for (const t of pending) {
      try {
        await client.post(`/trades/${t.id}/cancel-pending`);
      } catch (err) {
        failures.push(t.trading_symbol);
      }
    }
    setSkippingAll(false);
    if (failures.length > 0) {
      setMsg(`Couldn't skip ${failures.length} trade(s): ${failures.join(", ")}`);
    }
    load();
  }

  if (pending.length === 0) return null;

  return (
    <div style={styles.pendingBox}>
      <div style={styles.pendingHeaderRow}>
        <h3 style={{ ...styles.subheading, color: "var(--status-warn)", margin: 0 }}>
          ⚠ Awaiting manual placement ({pending.length})
        </h3>
        <button style={styles.cancelButton} onClick={skipAll} disabled={skippingAll || busy !== null}>
          {skippingAll ? "Skipping all..." : "Skip all"}
        </button>
      </div>
      <p style={styles.muted}>
        Place each of these yourself in the Groww app for Account B, then confirm here — only then does the next
        order's sizing correctly account for it.
      </p>
      {msg && <p style={{ color: "var(--loss)", fontSize: "0.85rem" }}>{msg}</p>}
      <table style={styles.table}>
        <thead>
          <tr>
            <Th>Time</Th>
            <Th>Symbol</Th>
            <Th>Side</Th>
            <Th align="right">Quantity to place on B</Th>
            <Th></Th>
          </tr>
        </thead>
        <tbody>
          {pending.map((t) => (
            <tr key={t.id}>
              <Td className="mono">{formatIST(t.created_at)}</Td>
              <Td>{t.trading_symbol}</Td>
              <Td>
                <strong style={{ color: t.transaction_type === "BUY" ? "var(--gain)" : "var(--loss)" }}>
                  {t.transaction_type}
                </strong>
              </Td>
              <Td align="right" className="mono">
                <strong>{t.mirrored_qty}</strong>
              </Td>
              <Td>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button style={styles.confirmButton} onClick={() => confirm(t.id)} disabled={busy === t.id || skippingAll}>
                    {busy === t.id ? "..." : "I placed this"}
                  </button>
                  <button style={styles.cancelButton} onClick={() => cancel(t.id)} disabled={busy === t.id || skippingAll}>
                    Skip
                  </button>
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatusBadge({ status }) {
  const colors = {
    copied: "var(--gain)",
    paper: "var(--accent)",
    failed: "var(--loss)",
    skipped: "var(--status-warn)",
    pending_confirmation: "var(--status-warn)",
    manually_confirmed: "var(--gain)",
    cancelled: "var(--text-secondary)",
  };
  return <span style={{ color: colors[status] || "var(--text-secondary)", fontWeight: 600 }}>{status}</span>;
}

const styles = {
  heading: { marginBottom: "1.25rem" },
  subheading: { marginTop: "2rem", marginBottom: "0.75rem", fontSize: "0.95rem", color: "var(--text-secondary)" },
  pendingBox: {
    marginTop: "1.5rem",
    padding: "1.25rem",
    background: "var(--mode-live-bg)",
    border: "1px solid var(--status-warn)",
    borderRadius: "var(--radius)",
  },
  pendingHeaderRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "1rem",
    marginBottom: "0.5rem",
  },
  mirroredPnlBox: {
    marginTop: "1.5rem",
    padding: "1.25rem",
    background: "var(--surface-raised)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
  },
  mirroredPnlHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "1rem",
  },
  mirroredPnlTotal: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: "1rem",
    marginBottom: "0.75rem",
    paddingBottom: "0.75rem",
    borderBottom: "1px solid var(--border)",
  },
  calcButton: {
    background: "var(--accent)",
    color: "#fff",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "0.5rem 1rem",
    fontWeight: 600,
    fontSize: "0.85rem",
    whiteSpace: "nowrap",
  },
  confirmButton: {
    background: "var(--status-ok)",
    color: "#0a1210",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.7rem",
    fontWeight: 700,
    fontSize: "0.78rem",
  },
  cancelButton: {
    background: "transparent",
    border: "1px solid var(--border)",
    color: "var(--text-secondary)",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.7rem",
    fontSize: "0.78rem",
  },
  cardRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
    gap: "0.75rem",
  },
  card: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "1rem",
  },
  cardLabel: { fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.4rem" },
  cardValue: { fontSize: "1.5rem", fontWeight: 600 },
  controlsRow: {
    marginTop: "1.25rem",
    display: "flex",
    alignItems: "center",
    gap: "1rem",
    flexWrap: "wrap",
  },
  syncButton: {
    background: "var(--surface-raised)",
    border: "1px solid var(--border)",
    color: "var(--text-primary)",
    borderRadius: "var(--radius-sm)",
    padding: "0.5rem 1rem",
    fontSize: "0.85rem",
  },
  scaleWarning: { color: "var(--status-warn)", fontSize: "0.8rem" },
  actionMsg: { color: "var(--text-secondary)", fontSize: "0.8rem" },
  muted: { color: "var(--text-secondary)" },
  pnlRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "1rem",
  },
  pnlPanel: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "1rem",
  },
  pnlHeader: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.6rem" },
  pnlTitle: { fontSize: "0.8rem", color: "var(--text-secondary)" },
  pnlValue: { fontSize: "1.25rem", fontWeight: 600 },
  pnlDualValue: { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.1rem" },
  pnlSubValue: { fontSize: "0.7rem", color: "var(--text-secondary)" },
  pnlError: { fontSize: "0.75rem", color: "var(--status-warn)" },
  miniTable: { width: "100%", borderCollapse: "collapse", fontSize: "0.78rem" },
  miniTh: { textAlign: "left", padding: "0.2rem 0", color: "var(--text-secondary)", fontWeight: 500, fontSize: "0.7rem" },
  miniTd: { padding: "0.25rem 0", borderTop: "1px solid var(--border)" },
  presetRow: {
    display: "flex",
    gap: "0.5rem",
    marginBottom: "0.75rem",
    flexWrap: "wrap",
  },
  presetButton: {
    background: "var(--surface-raised)",
    border: "1px solid var(--border)",
    color: "var(--text-secondary)",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.75rem",
    fontSize: "0.78rem",
  },
  presetButtonActive: {
    background: "var(--accent)",
    border: "1px solid var(--accent)",
    color: "#fff",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.75rem",
    fontSize: "0.78rem",
    fontWeight: 600,
  },
  dateForm: {
    display: "flex",
    alignItems: "flex-end",
    gap: "0.75rem",
    marginBottom: "1rem",
  },
  dateLabel: { display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.75rem", color: "var(--text-secondary)" },
  dateInput: {
    background: "var(--surface-raised)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    padding: "0.4rem 0.6rem",
    color: "var(--text-primary)",
    fontSize: "0.8rem",
  },
  smallButton: {
    background: "var(--surface-raised)",
    border: "1px solid var(--border)",
    color: "var(--text-primary)",
    borderRadius: "var(--radius-sm)",
    padding: "0.45rem 0.8rem",
    fontSize: "0.8rem",
  },
  smallButtonGhost: {
    background: "transparent",
    border: "none",
    color: "var(--text-secondary)",
    fontSize: "0.8rem",
    textDecoration: "underline",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "0.85rem",
  },
  th: {
    borderBottom: "1px solid var(--border)",
    padding: "0.5rem 0.75rem",
    color: "var(--text-secondary)",
    fontWeight: 500,
    fontSize: "0.75rem",
  },
  td: {
    borderBottom: "1px solid var(--border)",
    padding: "0.5rem 0.75rem",
  },
  correctionTag: {
    marginLeft: "0.5rem",
    fontSize: "0.65rem",
    color: "var(--status-warn)",
    border: "1px solid var(--status-warn)",
    borderRadius: "3px",
    padding: "0.05rem 0.35rem",
  },
  rawQtyHint: {
    fontSize: "0.7rem",
    color: "var(--text-secondary)",
  },
  errorReason: {
    marginTop: "0.2rem",
    fontSize: "0.7rem",
    color: "var(--loss)",
    fontWeight: 400,
    maxWidth: "220px",
    whiteSpace: "normal",
    wordBreak: "break-word",
  },
};
