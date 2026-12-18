import { useEffect, useState } from "react";
import client from "../api/client";

export default function Settings() {
  const [settings, setSettings] = useState(null);
  const [lossLimit, setLossLimit] = useState("");
  const [defaultLossLimit, setDefaultLossLimit] = useState("");
  const [scaleDown, setScaleDown] = useState("");
  const [ratioOverride, setRatioOverride] = useState("");
  const [debugLoggingEnabled, setDebugLoggingEnabled] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    const res = await client.get("/settings");
    setSettings(res.data);
    setLossLimit(res.data.daily_loss_limit ?? "");
    setDefaultLossLimit(res.data.default_daily_loss_limit ?? "");
    setScaleDown(res.data.scale_down_pct ?? "");
    const debugRes = await client.get("/debug/mode");
    setDebugLoggingEnabled(debugRes.data.debug_logging_enabled);
  }

  async function setTradingMode(mode) {
    if (mode === "live") {
      const confirmed = window.confirm(
        "Switch to LIVE mode? Real orders will be placed on Account B from now on."
      );
      if (!confirmed) return;
    }
    await client.put("/settings", { trading_mode: mode });
    setMsg(`Trading mode set to ${mode}.`);
    load();
  }

  async function saveLimits(e) {
    e.preventDefault();
    setMsg(null);
    try {
      await client.put("/settings", {
        daily_loss_limit: lossLimit === "" ? null : Number(lossLimit),
        default_daily_loss_limit: defaultLossLimit === "" ? undefined : Number(defaultLossLimit),
        scale_down_pct: scaleDown === "" ? null : Number(scaleDown),
      });
      setMsg("Risk limits saved.");
      load();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't save.");
    }
  }

  async function toggleDebugLogging() {
    setMsg(null);
    try {
      const res = await client.post("/debug/mode", null, { params: { enabled: !debugLoggingEnabled } });
      setDebugLoggingEnabled(res.data.debug_logging_enabled);
      setMsg(`Debug logging ${res.data.debug_logging_enabled ? "enabled" : "disabled"}.`);
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't toggle debug logging.");
    }
  }

  async function resetScale() {
    await client.put("/settings/reset-scale");
    setMsg("Scale multiplier reset to 100%.");
    load();
  }

  async function saveRatioOverride(e) {
    e.preventDefault();
    setMsg(null);
    try {
      await client.put("/settings/ratio-override", {
        ratio: ratioOverride === "" ? null : Number(ratioOverride),
      });
      setMsg(ratioOverride === "" ? "Ratio override cleared — using auto-calculated ratio." : "Manual ratio override set.");
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't save.");
    }
  }

  if (!settings) return <p style={{ color: "var(--text-secondary)" }}>Loading...</p>;

  return (
    <div>
      <h2 style={styles.heading}>Settings</h2>
      {msg && <p style={styles.msg}>{msg}</p>}

      <section style={styles.section}>
        <h3 style={styles.subheading}>Trading mode</h3>
        <p style={styles.muted}>
          Paper logs what would happen without placing real orders. Manual calculates and shows you exactly what to
          place on B yourself, waiting for your explicit confirmation before tracking updates. Live places
          automatically.
        </p>
        <div style={styles.modeButtons}>
          <button
            onClick={() => setTradingMode("paper")}
            style={{
              ...styles.modeButton,
              ...(settings.trading_mode === "paper" ? styles.modeButtonActivePaper : {}),
            }}
          >
            Paper
          </button>
          <button
            onClick={() => setTradingMode("manual")}
            style={{
              ...styles.modeButton,
              ...(settings.trading_mode === "manual" ? styles.modeButtonActiveManual : {}),
            }}
          >
            Manual
          </button>
          <button
            onClick={() => setTradingMode("live")}
            style={{
              ...styles.modeButton,
              ...(settings.trading_mode === "live" ? styles.modeButtonActiveLive : {}),
            }}
          >
            Live
          </button>
        </div>
      </section>

      <section style={styles.section}>
        <h3 style={styles.subheading}>Daily risk limit</h3>
        <p style={styles.muted}>
          If today's P&L on B hits this loss, all positions are squared off and sync pauses until you re-enable it
          (or automatically, the next day). Every weekday at 9:10 AM, this resets to the default below — so a limit
          changed for testing doesn't silently carry over.
        </p>
        <form onSubmit={saveLimits} style={styles.form}>
          <label style={styles.label}>
            Daily loss limit (₹) — today's, editable anytime
            <input
              type="number"
              value={lossLimit}
              onChange={(e) => setLossLimit(e.target.value)}
              placeholder="e.g. 5000"
              style={styles.input}
            />
          </label>
          <label style={styles.label}>
            Default loss limit (₹) — auto-applied every weekday morning
            <input
              type="number"
              value={defaultLossLimit}
              onChange={(e) => setDefaultLossLimit(e.target.value)}
              placeholder="e.g. 10000"
              style={styles.input}
            />
          </label>
          <label style={styles.label}>
            Scale-down on margin shortfall (%)
            <input
              type="number"
              value={scaleDown}
              onChange={(e) => setScaleDown(e.target.value)}
              placeholder="e.g. 50"
              style={styles.input}
            />
          </label>
          <button type="submit" style={styles.button}>
            Save limits
          </button>
        </form>

        {settings.current_scale_multiplier < 1 && (
          <div style={styles.scaleBox}>
            <span>
              Quantities currently scaled to {(settings.current_scale_multiplier * 100).toFixed(0)}% after a margin
              shortfall.
            </span>
            <button style={styles.smallButton} onClick={resetScale}>
              Reset to 100%
            </button>
          </div>
        )}
      </section>

      <section style={styles.section}>
        <h3 style={styles.subheading}>Manual ratio override</h3>
        <p style={styles.muted}>Leave blank to use the auto-calculated capital-based ratio.</p>
        <form onSubmit={saveRatioOverride} style={styles.form}>
          <label style={styles.label}>
            Fixed ratio
            <input
              type="number"
              step="0.01"
              value={ratioOverride}
              onChange={(e) => setRatioOverride(e.target.value)}
              placeholder="e.g. 0.5"
              style={styles.input}
            />
          </label>
          <button type="submit" style={styles.button}>
            Save
          </button>
        </form>
      </section>

      <section style={styles.section}>
        <h3 style={styles.subheading}>Debug logging</h3>
        <p style={styles.muted}>
          Turns on verbose logging (e.g. the risk monitor's own per-check details) for live debugging. Takes effect
          immediately, no restart needed either way.
        </p>
        <div style={styles.scaleBox}>
          <span>Debug logging is currently {debugLoggingEnabled ? "ON" : "OFF"}.</span>
          <button style={styles.smallButton} onClick={toggleDebugLogging}>
            Turn {debugLoggingEnabled ? "off" : "on"}
          </button>
        </div>
      </section>
    </div>
  );
}

const styles = {
  heading: { marginBottom: "1.25rem" },
  subheading: { fontSize: "0.95rem", marginBottom: "0.4rem" },
  muted: { color: "var(--text-secondary)", fontSize: "0.8rem", marginBottom: "0.9rem" },
  msg: { color: "var(--accent)", fontSize: "0.85rem" },
  section: {
    marginBottom: "1.5rem",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "1.25rem",
    maxWidth: 480,
  },
  modeButtons: { display: "flex", gap: "0.6rem" },
  modeButton: {
    flex: 1,
    padding: "0.6rem",
    background: "var(--surface-raised)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    color: "var(--text-secondary)",
    fontWeight: 600,
  },
  modeButtonActivePaper: {
    background: "var(--mode-paper-bg)",
    color: "var(--mode-paper)",
    borderColor: "var(--mode-paper)",
  },
  modeButtonActiveManual: {
    background: "var(--status-warn-bg, rgba(212, 163, 42, 0.12))",
    color: "var(--status-warn)",
    borderColor: "var(--status-warn)",
  },
  modeButtonActiveLive: {
    background: "var(--mode-live-bg)",
    color: "var(--mode-live)",
    borderColor: "var(--mode-live)",
  },
  form: { display: "flex", flexDirection: "column", gap: "0.75rem" },
  label: { display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", color: "var(--text-secondary)" },
  input: {
    background: "var(--surface-raised)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    padding: "0.5rem 0.65rem",
    color: "var(--text-primary)",
  },
  button: {
    background: "var(--accent)",
    color: "#0a1210",
    border: "none",
    borderRadius: "var(--radius-sm)",
    padding: "0.55rem 1rem",
    fontWeight: 600,
    fontSize: "0.85rem",
    alignSelf: "flex-start",
  },
  scaleBox: {
    marginTop: "1rem",
    padding: "0.75rem",
    background: "var(--mode-live-bg)",
    color: "var(--mode-live)",
    borderRadius: "var(--radius-sm)",
    fontSize: "0.8rem",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "0.75rem",
  },
  smallButton: {
    background: "transparent",
    border: "1px solid currentColor",
    color: "inherit",
    borderRadius: "var(--radius-sm)",
    padding: "0.3rem 0.6rem",
    fontSize: "0.75rem",
  },
};
