import { NavLink, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const { logout, isAdmin, isMainUser } = useAuth();
  const [summary, setSummary] = useState(null);
  const [confirmingKillSwitch, setConfirmingKillSwitch] = useState(false);
  const [killSwitchBusy, setKillSwitchBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const res = await client.get("/dashboard/summary");
        if (!cancelled) setSummary(res.data);
      } catch {
        // stays on last-known summary if a poll fails
      }
    }
    poll();
    const id = setInterval(poll, 10000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const isLive = summary?.trading_mode === "live";
  const isManual = summary?.trading_mode === "manual";

  async function toggleSync() {
    if (!summary) return;
    if (summary.sync_enabled && !confirmingKillSwitch) {
      setConfirmingKillSwitch(true);
      return;
    }
    setKillSwitchBusy(true);
    try {
      await client.put("/settings", { sync_enabled: !summary.sync_enabled });
      const res = await client.get("/dashboard/summary");
      setSummary(res.data);
    } finally {
      setKillSwitchBusy(false);
      setConfirmingKillSwitch(false);
    }
  }

  return (
    <div style={styles.shell}>
      {/* The one deliberately loud element: unmistakable when real money can move. */}
      <div
        style={{
          ...styles.modeBar,
          background: isLive ? "var(--mode-live-bg)" : isManual ? "var(--status-warn-bg, rgba(212, 163, 42, 0.12))" : "var(--mode-paper-bg)",
          color: isLive ? "var(--mode-live)" : isManual ? "var(--status-warn)" : "var(--mode-paper)",
        }}
      >
        <span style={styles.modeBarText}>
          {isLive
            ? "LIVE — real orders will be placed"
            : isManual
            ? "MANUAL — calculates sizing, awaits your confirmation before placing anything"
            : "PAPER — no real orders are placed"}
        </span>

        <div style={styles.modeBarRight}>
          {summary && (
            <div style={styles.statusMeta}>
              <span
                style={{
                  ...styles.statusDot,
                  background: summary.engine_running ? "var(--status-ok)" : "var(--text-secondary)",
                  boxShadow: summary.engine_running ? "0 0 6px var(--status-ok)" : "none",
                }}
              />
              <span style={styles.statusLabel}>Engine</span>
              <span style={styles.statusValue}>
                {summary.engine_running ? `Running (${summary.engine_mode})` : "Stopped"}
              </span>
              <span style={styles.statusDivider}>|</span>
              <span style={styles.statusLabel}>Source</span>
              <span style={styles.statusValue}>{summary.active_source_account_label || "None active"}</span>
            </div>
          )}

          {(isAdmin || isMainUser) && summary && (
            <div style={styles.killSwitchWrap}>
              {confirmingKillSwitch ? (
                <>
                  <span style={styles.confirmText}>Pause all syncing?</span>
                  <button style={styles.confirmYes} onClick={toggleSync} disabled={killSwitchBusy}>
                    Yes, pause
                  </button>
                  <button style={styles.confirmNo} onClick={() => setConfirmingKillSwitch(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  onClick={toggleSync}
                  disabled={killSwitchBusy}
                  style={summary.sync_enabled ? styles.killSwitchOn : styles.killSwitchOff}
                >
                  {summary.sync_enabled ? "⏸ Pause sync" : "▶ Resume sync"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={styles.body}>
        <nav style={styles.sidebar}>
          <div style={styles.brand}>
            <div style={styles.brandTitle}>OptionsMirror</div>
            <div style={styles.brandTagline}>One Strategy, Two Accounts</div>
          </div>

          <NavLink to="/" end style={navStyle}>
            Dashboard
          </NavLink>
          {(isAdmin || isMainUser) && (
            <NavLink to="/accounts" style={navStyle}>
              Accounts
            </NavLink>
          )}
          {(isAdmin || isMainUser) && (
            <NavLink to="/settings" style={navStyle}>
              Settings
            </NavLink>
          )}
          {(isAdmin || isMainUser) && (
            <NavLink to="/risk-events" style={navStyle}>
              Risk Events
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/invites" style={navStyle}>
              Invites
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/users" style={navStyle}>
              Users
            </NavLink>
          )}

          <button onClick={logout} style={styles.logoutButton}>
            Sign out
          </button>
        </nav>

        <main style={styles.main}>
          <Outlet context={{ summary }} />
        </main>
      </div>
    </div>
  );
}

function navStyle({ isActive }) {
  return {
    display: "block",
    padding: "0.6rem 0.9rem",
    borderRadius: "var(--radius-sm)",
    color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
    background: isActive ? "var(--surface-raised)" : "transparent",
    fontSize: "0.875rem",
    marginBottom: "0.15rem",
  };
}

const styles = {
  shell: {
    display: "flex",
    flexDirection: "column",
    height: "100vh",
  },
  modeBar: {
    padding: "0.5rem 1.25rem",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "0.8rem",
    fontWeight: 600,
    borderBottom: "1px solid var(--border)",
  },
  modeBarText: {
    letterSpacing: "0.01em",
  },
  modeBarRight: {
    display: "flex",
    alignItems: "center",
    gap: "1rem",
  },
  statusMeta: {
    display: "flex",
    alignItems: "center",
    gap: "0.45rem",
    padding: "0.3rem 0.7rem",
    background: "rgba(0, 0, 0, 0.18)",
    borderRadius: "var(--radius-sm)",
  },
  statusDot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  statusLabel: {
    fontSize: "0.72rem",
    color: "var(--text-secondary)",
    textTransform: "uppercase",
    letterSpacing: "0.03em",
  },
  statusValue: {
    fontSize: "0.8rem",
    fontWeight: 700,
    fontFamily: "var(--font-mono)",
    color: "var(--text-primary)",
  },
  statusDivider: {
    color: "var(--text-secondary)",
    opacity: 0.4,
    margin: "0 0.1rem",
  },
  killSwitchWrap: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
  },
  killSwitchOn: {
    background: "var(--status-error)",
    color: "#fff",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "0.4rem 0.9rem",
    fontWeight: 700,
    fontSize: "0.8rem",
  },
  killSwitchOff: {
    background: "var(--status-ok)",
    color: "#0a1210",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "0.4rem 0.9rem",
    fontWeight: 700,
    fontSize: "0.8rem",
  },
  confirmText: {
    fontSize: "0.75rem",
  },
  confirmYes: {
    background: "var(--status-error)",
    color: "#fff",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.7rem",
    fontWeight: 700,
    fontSize: "0.75rem",
  },
  confirmNo: {
    background: "transparent",
    border: "1px solid currentColor",
    color: "inherit",
    borderRadius: "var(--radius-sm)",
    padding: "0.35rem 0.7rem",
    fontSize: "0.75rem",
  },
  sidebar: {
    width: 220,
    borderRight: "1px solid var(--border)",
    padding: "1.25rem 0.75rem",
    display: "flex",
    flexDirection: "column",
    background: "var(--surface)",
  },
  brand: {
    padding: "0 0.15rem 1.5rem",
  },
  brandTitle: {
    fontSize: "1rem",
    fontWeight: 700,
  },
  brandTagline: {
    fontSize: "0.7rem",
    color: "var(--text-secondary)",
    marginTop: "0.15rem",
  },
  logoutButton: {
    marginTop: "auto",
    background: "transparent",
    border: "1px solid var(--border)",
    color: "var(--text-secondary)",
    borderRadius: "var(--radius-sm)",
    padding: "0.5rem",
    fontSize: "0.8rem",
  },
  body: {
    display: "flex",
    flex: 1,
    minHeight: 0,
  },
  main: {
    flex: 1,
    overflow: "auto",
    padding: "1.75rem",
  },
};
