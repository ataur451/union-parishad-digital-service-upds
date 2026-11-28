import React, { useEffect, useState } from 'react';
import { fetchFailedLoginSummary } from '../services/api';
import type { FailedLoginSummary } from '../types/service';

type SummaryKey = 'ip_address' | 'account';

interface FailedLoginEntry {
  label: string;
  failed_attempts: number;
  last_attempt_at: string | null;
}

function aggregateFailedLogins(
  summaries: FailedLoginSummary[],
  key: SummaryKey
): FailedLoginEntry[] {
  const grouped = new Map<string, FailedLoginEntry>();
  for (const summary of summaries) {
    const label = summary[key] || 'Unknown';
    const entry = grouped.get(label);
    if (entry) {
      entry.failed_attempts += summary.failed_attempts;
      if (
        summary.last_attempt_at &&
        (!entry.last_attempt_at ||
          Date.parse(summary.last_attempt_at) > Date.parse(entry.last_attempt_at))
      ) {
        entry.last_attempt_at = summary.last_attempt_at;
      }
    } else {
      grouped.set(label, {
        label,
        failed_attempts: summary.failed_attempts,
        last_attempt_at: summary.last_attempt_at,
      });
    }
  }
  return Array.from(grouped.values()).sort(
    (left, right) =>
      right.failed_attempts - left.failed_attempts ||
      Date.parse(right.last_attempt_at || '') - Date.parse(left.last_attempt_at || '')
  );
}

export const AdminSecurityPage: React.FC = () => {
  const [summaries, setSummaries] = useState<FailedLoginSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchFailedLoginSummary()
      .then((result) => {
        if (active) setSummaries(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load failed login activity.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const byIp = aggregateFailedLogins(summaries, 'ip_address');
  const byAccount = aggregateFailedLogins(summaries, 'account');

  return (
    <section className="admin-security">
      <header className="section-header">
        <h2>Security</h2>
        <p>Failed sign-in attempts grouped by source IP address and account.</p>
      </header>

      {error && <div className="alert-error" role="alert">{error}</div>}
      {loading && <div className="loading-box">Loading failed login activity...</div>}

      {!loading && !error && (
        <div className="security-summary-grid">
          <section className="card-box" aria-label="Failed logins by IP">
            <h3>Failed Logins by IP</h3>
            <p className="muted-text">Counts are combined across accounts from each address.</p>
            {byIp.length === 0 ? (
              <p className="empty-box">No failed login attempts recorded.</p>
            ) : (
              <div className="table-responsive">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">IP Address</th>
                      <th scope="col">Failed Attempts</th>
                      <th scope="col">Last Attempt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byIp.map((entry) => (
                      <tr key={entry.label}>
                        <td>{entry.label}</td>
                        <td><span className="badge badge-danger">{entry.failed_attempts}</span></td>
                        <td>{entry.last_attempt_at ? new Date(entry.last_attempt_at).toLocaleString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card-box" aria-label="Failed logins by account">
            <h3>Failed Logins by Account</h3>
            <p className="muted-text">Counts are combined across source IP addresses.</p>
            {byAccount.length === 0 ? (
              <p className="empty-box">No failed login attempts recorded.</p>
            ) : (
              <div className="table-responsive">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Account</th>
                      <th scope="col">Failed Attempts</th>
                      <th scope="col">Last Attempt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byAccount.map((entry) => (
                      <tr key={entry.label}>
                        <td>{entry.label}</td>
                        <td><span className="badge badge-danger">{entry.failed_attempts}</span></td>
                        <td>{entry.last_attempt_at ? new Date(entry.last_attempt_at).toLocaleString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
};
