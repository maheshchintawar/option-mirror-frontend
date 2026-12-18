import { useEffect, useState } from "react";
import client from "../api/client";
import { formatIST } from "../utils/time";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    client
      .get("/auth/users")
      .then((res) => setUsers(res.data))
      .finally(() => setLoading(false));
  }, []);

  const roleColors = {
    admin: "var(--mode-live)",
    main_user: "var(--accent)",
    source_owner: "var(--text-secondary)",
  };

  return (
    <div>
      <h2 style={styles.heading}>Users</h2>
      {loading ? (
        <p style={styles.muted}>Loading...</p>
      ) : (
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Email</th>
              <th style={styles.th}>Role</th>
              <th style={styles.th}>Scoped account</th>
              <th style={styles.th}>Joined</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td style={styles.td}>{u.email}</td>
                <td style={styles.td}>
                  <span style={{ color: roleColors[u.role] || "var(--text-primary)", fontWeight: 600 }}>{u.role}</span>
                </td>
                <td style={styles.td} className="mono">
                  {u.source_account_id ? u.source_account_id.slice(0, 8) + "…" : "—"}
                </td>
                <td style={styles.td} className="mono">
                  {formatIST(u.created_at, { hour: undefined, minute: undefined, second: undefined })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

const styles = {
  heading: { marginBottom: "1.25rem" },
  muted: { color: "var(--text-secondary)" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" },
  th: { borderBottom: "1px solid var(--border)", padding: "0.5rem", color: "var(--text-secondary)", textAlign: "left", fontSize: "0.75rem" },
  td: { borderBottom: "1px solid var(--border)", padding: "0.5rem" },
};
