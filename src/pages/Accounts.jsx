import { useEffect, useState } from "react";
import client from "../api/client";

export default function Accounts() {
  const [sources, setSources] = useState([]);
  const [dest, setDest] = useState(null);
  const [engineStatus, setEngineStatus] = useState(null);
  const [riskStatus, setRiskStatus] = useState(null);
  const [reconStatus, setReconStatus] = useState(null);
  const [msg, setMsg] = useState(null);
  const [showAddSource, setShowAddSource] = useState(false);
  const [resyncResult, setResyncResult] = useState(null);
  const [resyncing, setResyncing] = useState(false);
  const [confirmingRecon, setConfirmingRecon] = useState(false);
  const [confirmingResync, setConfirmingResync] = useState(false);

  useEffect(() => {
    loadAll();
    // Poll engine/risk/reconciliation status live, same cadence as
    // everything else we've been eyeballing via Swagger all along.
    const id = setInterval(loadStatuses, 5000);
    return () => clearInterval(id);
  }, []);

  async function loadAll() {
    try {
      const [srcRes, destRes] = await Promise.all([
        client.get("/accounts/source"),
        client.get("/accounts/destination").catch(() => ({ data: null })),
      ]);
      setSources(srcRes.data);
      setDest(destRes.data);
      await loadStatuses();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't load accounts.");
    }
  }

  async function loadStatuses() {
    try {
      const [engineRes, riskRes, reconRes] = await Promise.all([
        client.get("/engine/status"),
        client.get("/risk/status").catch(() => ({ data: null })),
        client.get("/reconciliation/status").catch(() => ({ data: null })),
      ]);
      setEngineStatus(engineRes.data);
      setRiskStatus(riskRes.data);
      setReconStatus(reconRes.data);
    } catch {
      // keep last-known statuses on a transient failure
    }
  }

  async function activate(id) {
    setMsg(null);
    try {
      await client.post(`/accounts/source/${id}/activate`);
      setMsg("Source account activated.");
      loadAll();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't activate.");
    }
  }

  async function deactivate(id) {
    setMsg(null);
    try {
      await client.post(`/accounts/source/${id}/deactivate`);
      setMsg("Source account deactivated.");
      loadAll();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't deactivate.");
    }
  }

  async function startEngine(mode) {
    setMsg(null);
    try {
      await client.post("/engine/start", { mode });
      setMsg(`Engine started (${mode} mode).`);
      loadStatuses();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't start engine.");
    }
  }

  async function stopEngine() {
    setMsg(null);
    try {
      await client.post("/engine/stop");
      setMsg("Engine stopped.");
      loadStatuses();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't stop engine.");
    }
  }

  async function toggleRiskMonitor() {
    setMsg(null);
    try {
      if (riskStatus?.is_running) {
        await client.post("/risk/stop");
      } else {
        await client.post("/risk/start");
      }
      loadStatuses();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't change risk monitor state.");
    }
  }

  async function toggleReconciliationService() {
    // Starting places real orders automatically -- confirm first.
    // Stopping is always safe, no confirm needed.
    if (!reconStatus?.is_running && !confirmingRecon) {
      setConfirmingRecon(true);
      return;
    }
    setConfirmingRecon(false);
    setMsg(null);
    try {
      if (reconStatus?.is_running) {
        await client.post("/reconciliation/stop");
      } else {
        await client.post("/reconciliation/start");
      }
      loadStatuses();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't change reconciliation service state.");
    }
  }

  async function resyncNow() {
    if (!confirmingResync) {
      setConfirmingResync(true);
      return;
    }
    setConfirmingResync(false);
    setResyncing(true);
    setResyncResult(null);
    try {
      const res = await client.post("/reconciliation/run-now");
      setResyncResult(res.data.corrections_made);
    } catch (err) {
      setResyncResult([`Failed: ${err.response?.data?.detail || "unknown error"}`]);
    } finally {
      setResyncing(false);
    }
  }

  return (
    <div>
      <h2 style={styles.heading}>Accounts</h2>
      {msg && <p style={styles.msg}>{msg}</p>}

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <h3 style={styles.subheading}>Source accounts</h3>
          <button style={styles.smallButton} onClick={() => setShowAddSource((v) => !v)}>
            {showAddSource ? "Cancel" : "+ Add source account"}
          </button>
        </div>

        {showAddSource && (
          <AddSourceForm
            onDone={() => {
              setShowAddSource(false);
              loadAll();
            }}
          />
        )}

        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Label</th>
              <th style={styles.th}>API key</th>
              <th style={styles.th}>Static IP</th>
              <th style={styles.th}>Active</th>
              <th style={styles.th}></th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => (
              <tr key={s.id}>
                <td style={styles.td}>{s.label}</td>
                <td style={{ ...styles.td }} className="mono">{s.api_key_masked}</td>
                <td style={styles.td}>{s.static_ip || "—"}</td>
                <td style={styles.td}>
                  {s.is_active ? <span style={{ color: "var(--gain)" }}>active</span> : "—"}
                </td>
                <td style={styles.td}>
                  {s.is_active ? (
                    <button style={styles.smallButtonGhost} onClick={() => deactivate(s.id)}>
                      Deactivate
                    </button>
                  ) : (
                    <button style={styles.smallButton} onClick={() => activate(s.id)}>
                      Activate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section style={styles.section}>
        <h3 style={styles.subheading}>Destination account (Aai's Account)</h3>
        {dest ? (
          <table style={styles.table}>
            <tbody>
              <tr>
                <td style={styles.td}>API key</td>
                <td style={styles.td} className="mono">{dest.api_key_masked}</td>
              </tr>
              <tr>
                <td style={styles.td}>Static IP</td>
                <td style={styles.td}>{dest.static_ip || "—"}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <p style={styles.muted}>Not set up yet.</p>
        )}
      </section>

      <section style={styles.section}>
        <h3 style={styles.subheading}>Copy engine</h3>
        <p style={styles.muted}>
          Status:{" "}
          <span style={{ color: engineStatus?.is_running ? "var(--gain)" : "var(--text-secondary)" }}>
            {engineStatus?.is_running ? `running (${engineStatus.mode})` : "stopped"}
          </span>
        </p>
        {engineStatus?.last_error && (
          <p style={{ color: "var(--loss)", fontSize: "0.8rem" }}>{engineStatus.last_error.split("\n")[0]}</p>
        )}
        {engineStatus?.is_running ? (
          <button style={styles.button} onClick={stopEngine}>
            Stop engine
          </button>
        ) : (
          <div style={{ display: "flex", gap: "0.6rem" }}>
            <button style={styles.button} onClick={() => startEngine("feed")}>
              Start (live feed)
            </button>
            <button style={styles.smallButton} onClick={() => startEngine("polling")}>
              Start (polling fallback)
            </button>
          </div>
        )}

        {engineStatus?.is_running && (
          <div style={styles.healthBox}>
            <div style={styles.healthRow}>
              <span style={styles.healthLabel}>Events received</span>
              <span className="mono">{engineStatus.raw_events_received}</span>
            </div>
            {engineStatus.last_processed_debug && (
              <>
                <div style={styles.healthRow}>
                  <span style={styles.healthLabel}>Last processed</span>
                  <span className="mono">{engineStatus.last_processed_debug.trading_symbol}</span>
                </div>
                <div style={styles.healthRow}>
                  <span style={styles.healthLabel}>Fill delta</span>
                  <span className="mono">
                    {engineStatus.last_processed_debug.previous_filled_qty} → {engineStatus.last_processed_debug.new_filled_qty}{" "}
                    (Δ{engineStatus.last_processed_debug.delta})
                  </span>
                </div>
              </>
            )}
            {engineStatus.last_watchdog_debug && (
              <>
                <div style={styles.healthRow}>
                  <span style={styles.healthLabel}>Last watchdog check</span>
                  <span
                    className="mono"
                    style={{ color: engineStatus.last_watchdog_debug.passed ? "var(--status-ok)" : "var(--loss)", fontWeight: 700 }}
                  >
                    {engineStatus.last_watchdog_debug.passed ? "PASSED" : "HALTED"}
                  </span>
                </div>
                <div style={styles.healthRow}>
                  <span style={styles.healthLabel}>Batch</span>
                  <span className="mono">{engineStatus.last_watchdog_debug.symbols.join(", ")}</span>
                </div>
                <div style={styles.healthRow}>
                  <span style={styles.healthLabel}>Formula vs observed</span>
                  <span className="mono">
                    ₹{engineStatus.last_watchdog_debug.formula_total.toFixed(0)} vs ₹{engineStatus.last_watchdog_debug.observed_delta.toFixed(0)}{" "}
                    ({(engineStatus.last_watchdog_debug.pct_diff * 100).toFixed(1)}% diff)
                  </span>
                </div>
                {!engineStatus.last_watchdog_debug.passed && (
                  <p style={{ fontSize: "0.78rem", color: "var(--loss)", marginTop: "0.4rem" }}>
                    ⚠ This batch was halted -- nothing was placed on B. Check the trades table (status "skipped") for
                    each affected symbol, and Risk Events for details.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </section>

      <section style={styles.section}>
        <h3 style={styles.subheading}>Automation services</h3>
        <div style={styles.serviceRow}>
          <div>
            <div style={styles.serviceName}>Risk monitor</div>
            <div style={styles.muted}>
              {riskStatus?.is_running ? (
                <span style={{ color: "var(--gain)" }}>
                  running{riskStatus.last_checked_pnl != null ? ` · last checked P&L: ₹${riskStatus.last_checked_pnl.toFixed(2)}` : ""}
                </span>
              ) : (
                "stopped"
              )}
            </div>
          </div>
          <button style={styles.smallButton} onClick={toggleRiskMonitor}>
            {riskStatus?.is_running ? "Stop" : "Start"}
          </button>
        </div>
        <div style={styles.serviceRow}>
          <div>
            <div style={styles.serviceName}>Auto-Correct Positions (background, every 60s)</div>
            <div style={styles.muted}>{reconStatus?.is_running ? <span style={{ color: "var(--gain)" }}>running</span> : "stopped"}</div>
          </div>
          {confirmingRecon ? (
            <div style={styles.confirmRow}>
              <span style={styles.confirmText}>Places real orders automatically. Start?</span>
              <button style={styles.confirmYesSmall} onClick={toggleReconciliationService}>
                Yes, start
              </button>
              <button style={styles.smallButtonGhost} onClick={() => setConfirmingRecon(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button style={styles.smallButton} onClick={toggleReconciliationService}>
              {reconStatus?.is_running ? "Stop" : "Start"}
            </button>
          )}
        </div>
      </section>

      <section style={styles.section}>
        <h3 style={styles.subheading}>Check &amp; Correct Positions Now</h3>
        <p style={styles.muted}>
          Compares the source's and destination's positions right now and places a real order on the destination
          to correct any mismatch, sized using the same capital-percentage logic as live mirroring. Runs once,
          only when you press this.
        </p>
        {confirmingResync ? (
          <div style={styles.confirmRow}>
            <span style={styles.confirmText}>This will place real orders on B if a mismatch is found. Continue?</span>
            <button style={styles.confirmYesSmall} onClick={resyncNow}>
              Yes, check &amp; correct
            </button>
            <button style={styles.smallButtonGhost} onClick={() => setConfirmingResync(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button style={styles.button} onClick={resyncNow} disabled={resyncing}>
            {resyncing ? "Checking..." : "Check & Correct Positions Now"}
          </button>
        )}
        {resyncResult && (
          <div style={styles.resyncResult}>
            {resyncResult.length === 0 ? (
              <span style={{ color: "var(--gain)" }}>Everything already matches — no corrections needed.</span>
            ) : (
              <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.1rem" }}>
                {resyncResult.map((c, i) => (
                  <li key={i} style={{ fontSize: "0.8rem", marginBottom: "0.25rem" }}>
                    {c}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <SizingPreview />
    </div>
  );
}

function SizingPreview() {
  const [underlying, setUnderlying] = useState("NIFTY");
  const [expiries, setExpiries] = useState([]);
  const [expiry, setExpiry] = useState("");
  const [chain, setChain] = useState(null);
  const [selectedStrike, setSelectedStrike] = useState("");
  const [leg, setLeg] = useState("CE");
  const [quantity, setQuantity] = useState("");
  const [transactionType, setTransactionType] = useState("SELL");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [chainLoading, setChainLoading] = useState(false);

  useEffect(() => {
    setExpiry("");
    setChain(null);
    setSelectedStrike("");
    client
      .get("/instruments/expiries", { params: { underlying } })
      .then((res) => setExpiries(res.data.expiries))
      .catch(() => setExpiries([]));
  }, [underlying]);

  useEffect(() => {
    if (!expiry) return;
    setChainLoading(true);
    setSelectedStrike("");
    client
      .get("/instruments/option-chain", { params: { underlying, expiry_date: expiry } })
      .then((res) => setChain(res.data))
      .catch(() => setChain(null))
      .finally(() => setChainLoading(false));
  }, [expiry]);

  const tradingSymbol =
    selectedStrike && chain
      ? chain.strikes.find((s) => s.strike === selectedStrike)?.[leg === "CE" ? "ce_trading_symbol" : "pe_trading_symbol"]
      : null;

  async function submit(e) {
    e.preventDefault();
    if (!tradingSymbol) {
      setError("Pick an expiry and strike first.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await client.post("/sizing/preview", {
        trading_symbol: tradingSymbol,
        quantity: Number(quantity),
        transaction_type: transactionType,
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Couldn't calculate.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={styles.section}>
      <h3 style={styles.subheading}>Preview sizing</h3>
      <p style={styles.muted}>
        See what quantity B would get for a hypothetical trade on A, using live capital data — nothing gets placed.
      </p>

      <div style={styles.previewForm}>
        <select value={underlying} onChange={(e) => setUnderlying(e.target.value)} style={styles.input}>
          <option value="NIFTY">NIFTY</option>
          <option value="SENSEX">SENSEX</option>
        </select>

        <select value={expiry} onChange={(e) => setExpiry(e.target.value)} style={styles.input}>
          <option value="">Select expiry</option>
          {expiries.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>

        <select
          value={selectedStrike}
          onChange={(e) => setSelectedStrike(e.target.value)}
          disabled={!chain}
          style={styles.input}
        >
          <option value="">{chainLoading ? "Loading strikes..." : "Select strike"}</option>
          {chain?.strikes.map((s) => (
            <option key={s.strike} value={s.strike}>
              {s.strike}
            </option>
          ))}
        </select>

        <select value={leg} onChange={(e) => setLeg(e.target.value)} style={styles.input}>
          <option value="CE">CE</option>
          <option value="PE">PE</option>
        </select>
      </div>

      {chain && (
        <p style={styles.muted}>
          {underlying} spot: <span className="mono">{chain.underlying_ltp}</span>
          {selectedStrike && tradingSymbol && (
            <>
              {" · "}
              {tradingSymbol}{" "}
              LTP:{" "}
              <span className="mono">
                {chain.strikes.find((s) => s.strike === selectedStrike)?.[leg === "CE" ? "ce_ltp" : "pe_ltp"]}
              </span>
            </>
          )}
        </p>
      )}

      <form onSubmit={submit} style={styles.previewForm}>
        <input
          placeholder="Quantity"
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          required
          style={{ ...styles.input, width: 110 }}
        />
        <select
          value={transactionType}
          onChange={(e) => setTransactionType(e.target.value)}
          style={styles.input}
        >
          <option value="SELL">SELL</option>
          <option value="BUY">BUY</option>
        </select>
        <button type="submit" disabled={loading} style={styles.button}>
          {loading ? "Calculating..." : "Preview"}
        </button>
      </form>
      {error && <p style={{ color: "var(--loss)", fontSize: "0.8rem" }}>{error}</p>}
      {result && (
        <div style={styles.resyncResult}>
          <div>
            This would use <strong>{(result.pct_of_a_capital_used * 100).toFixed(1)}%</strong> of A's capital
          </div>
          <div>
            B would get: <strong className="mono">{result.mirrored_qty}</strong> qty ({result.lots} lot
            {result.lots === 1 ? "" : "s"} of {result.lot_size})
          </div>
        </div>
      )}
    </section>
  );
}

function AddSourceForm({ onDone }) {
  const [form, setForm] = useState({ label: "", api_key: "", api_secret: "", totp_secret: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await client.post("/accounts/source", form);
      onDone();
    } catch (err) {
      setError(err.response?.data?.detail || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} style={styles.form}>
      <input
        placeholder="Label (e.g. A1)"
        value={form.label}
        onChange={(e) => setForm({ ...form, label: e.target.value })}
        required
        style={styles.input}
      />
      <input
        placeholder="API key (TOTP Token JWT)"
        value={form.api_key}
        onChange={(e) => setForm({ ...form, api_key: e.target.value })}
        required
        style={styles.input}
      />
      <input
        placeholder="API secret (unused by TOTP flow, any value)"
        value={form.api_secret}
        onChange={(e) => setForm({ ...form, api_secret: e.target.value })}
        required
        style={styles.input}
      />
      <input
        placeholder="TOTP secret"
        value={form.totp_secret}
        onChange={(e) => setForm({ ...form, totp_secret: e.target.value })}
        required
        style={styles.input}
      />
      {error && <p style={{ color: "var(--loss)", fontSize: "0.8rem" }}>{error}</p>}
      <button type="submit" disabled={saving} style={styles.button}>
        {saving ? "Saving..." : "Save source account"}
      </button>
    </form>
  );
}

const styles = {
  heading: { marginBottom: "1.25rem" },
  subheading: { fontSize: "0.95rem", color: "var(--text-secondary)" },
  section: {
    marginBottom: "2rem",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "1.25rem",
  },
  sectionHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", marginTop: "0.5rem" },
  th: { borderBottom: "1px solid var(--border)", padding: "0.5rem", color: "var(--text-secondary)", textAlign: "left", fontSize: "0.75rem" },
  td: { borderBottom: "1px solid var(--border)", padding: "0.5rem" },
  muted: { color: "var(--text-secondary)", fontSize: "0.85rem" },
  msg: { color: "var(--accent)", fontSize: "0.85rem" },
  resyncResult: {
    marginTop: "0.75rem",
    padding: "0.75rem",
    background: "var(--surface-raised)",
    borderRadius: "var(--radius-sm)",
    fontSize: "0.85rem",
  },
  healthBox: {
    marginTop: "1rem",
    padding: "0.75rem 1rem",
    background: "var(--surface-raised)",
    borderRadius: "var(--radius-sm)",
    display: "flex",
    flexDirection: "column",
    gap: "0.4rem",
  },
  healthRow: { display: "flex", justifyContent: "space-between", fontSize: "0.8rem" },
  healthLabel: { color: "var(--text-secondary)" },
  serviceRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "0.6rem 0",
    borderBottom: "1px solid var(--border)",
  },
  serviceName: { fontSize: "0.85rem", fontWeight: 500 },
  button: {
    background: "var(--accent)",
    color: "#0a1210",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "0.55rem 1rem",
    fontWeight: 600,
    fontSize: "0.85rem",
    marginTop: "0.5rem",
  },
  smallButton: {
    background: "var(--surface-raised)",
    border: "1px solid var(--border)",
    color: "var(--text-primary)",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.7rem",
    fontSize: "0.8rem",
  },
  smallButtonGhost: {
    background: "transparent",
    border: "1px solid var(--border)",
    color: "var(--text-secondary)",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.7rem",
    fontSize: "0.8rem",
  },
  confirmRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.6rem",
    flexWrap: "wrap",
  },
  confirmText: {
    fontSize: "0.8rem",
    color: "var(--status-warn)",
  },
  confirmYesSmall: {
    background: "var(--status-error)",
    color: "#fff",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.7rem",
    fontWeight: 700,
    fontSize: "0.8rem",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "0.6rem",
    maxWidth: 360,
    marginBottom: "1rem",
    padding: "1rem",
    background: "var(--surface-raised)",
    borderRadius: "var(--radius-sm)",
  },
  previewForm: {
    display: "flex",
    gap: "0.6rem",
    flexWrap: "wrap",
    alignItems: "center",
    marginTop: "0.75rem",
  },
  input: {
    background: "var(--bg)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    padding: "0.5rem 0.65rem",
    color: "var(--text-primary)",
    fontSize: "0.85rem",
  },
};
