import { useEffect, useState } from "react";
import client from "../api/client";

export default function Invites() {
  const [invites, setInvites] = useState([]);
  const [role, setRole] = useState("main_user");
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [sources, setSources] = useState([]);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    load();
    client.get("/accounts/source").then((res) => setSources(res.data));
  }, []);

  async function load() {
    const res = await client.get("/auth/invites");
    setInvites(res.data);
  }

  async function createInvite(e) {
    e.preventDefault();
    setMsg(null);
    try {
      const payload = { role };
      if (role === "source_owner" && sourceAccountId) payload.source_account_id = sourceAccountId;
      const res = await client.post("/auth/invites", payload);
      setMsg(`Invite created: ${res.data.code} — share this with them to sign up.`);
      load();
    } catch (err) {
      setMsg(err.response?.data?.detail || "Couldn't create invite.");
    }
  }

  return (
    <div>
      <h2 style={styles.heading}>Invites</h2>

      <section style={styles.section}>
        <h3 style={styles.subheading}>Create an invite</h3>
        <form onSubmit={createInvite} style={styles.form}>
          <label style={styles.label}>
            Role
            <select value={role} onChange={(e) => setRole(e.target.value)} style={styles.input}>
              <option value="main_user">Main user</option>
              <option value="source_owner">Source owner (view-only, scoped)</option>
              <option value="admin">Admin</option>
            </select>
          </label>

          {role === "source_owner" && (
            <label style={styles.label}>
              Scoped to source account
              <select value={sourceAccountId} onChange={(e) => setSourceAccountId(e.target.value)} style={styles.input}>
                <option value="">Select an account</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button type="submit" style={styles.button}>
            Create invite
          </button>
        </form>
        {msg && <p style={styles.msg}>{msg}</p>}
      </section>

      <section style={styles.section}>
        <h3 style={styles.subheading}>All invites</h3>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Code</th>
              <th style={styles.th}>Role</th>
              <th style={styles.th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {invites.map((i) => (
              <tr key={i.code}>
                <td style={styles.td} className="mono">{i.code}</td>
                <td style={styles.td}>{i.role}</td>
                <td style={styles.td}>
                  {i.is_used ? <span style={{ color: "var(--text-secondary)" }}>used</span> : <span style={{ color: "var(--gain)" }}>unused</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

const styles = {
  heading: { marginBottom: "1.25rem" },
  subheading: { fontSize: "0.95rem", marginBottom: "0.75rem" },
  section: {
    marginBottom: "1.5rem",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "1.25rem",
    maxWidth: 480,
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
  msg: { color: "var(--accent)", fontSize: "0.8rem", marginTop: "0.75rem" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" },
  th: { borderBottom: "1px solid var(--border)", padding: "0.5rem", color: "var(--text-secondary)", textAlign: "left", fontSize: "0.75rem" },
  td: { borderBottom: "1px solid var(--border)", padding: "0.5rem" },
};
