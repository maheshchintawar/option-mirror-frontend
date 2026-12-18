import { useEffect, useState } from "react";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";
import { formatIST } from "../utils/time";

export default function SourceOwnerDashboard() {
  const [account, setAccount] = useState(null);
  const [trades, setTrades] = useState([]);
  const { logout } = useAuth();

  useEffect(() => {
    client.get("/accounts/source/me").then((res) => setAccount(res.data));
    client.get("/trades/me", { params: { limit: 50 } }).then((res) => setTrades(res.data));
  }, []);

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>OptionsMirror</h1>
          <p style={styles.subtitle}>{account ? `Viewing: ${account.label}` : "Loading account..."}</p>
        </div>
        <button onClick={logout} style={styles.logoutButton}>
          Sign out
        </button>
      </div>

      <p style={styles.note}>You have view-only access to trades copied from this account.</p>

      <table style={styles.table}>
        <thead>
          <tr>
            <th style={styles.th}>Time</th>
            <th style={styles.th}>Symbol</th>
            <th style={styles.th}>Side</th>
            <th style={styles.th}>Qty</th>
            <th style={styles.th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {trades.map((t) => (
            <tr key={t.id}>
              <td style={styles.td} className="mono">{formatIST(t.created_at)}</td>
              <td style={styles.td}>{t.trading_symbol}</td>
              <td style={styles.td}>{t.transaction_type}</td>
              <td style={styles.td} className="mono">{t.source_fill_qty}</td>
              <td style={styles.td}>{t.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {trades.length === 0 && <p style={styles.note}>No trades recorded yet.</p>}
    </div>
  );
}

const styles = {
  page: { padding: "2rem", maxWidth: 800, margin: "0 auto" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.5rem" },
  title: { fontSize: "1.25rem" },
  subtitle: { color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "0.25rem" },
  note: { color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "1.5rem" },
  logoutButton: {
    background: "transparent",
    border: "1px solid var(--border)",
    color: "var(--text-secondary)",
    borderRadius: "var(--radius-sm)",
    padding: "0.5rem 0.9rem",
    fontSize: "0.8rem",
  },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" },
  th: { borderBottom: "1px solid var(--border)", padding: "0.5rem", color: "var(--text-secondary)", textAlign: "left", fontSize: "0.75rem" },
  td: { borderBottom: "1px solid var(--border)", padding: "0.5rem" },
};
