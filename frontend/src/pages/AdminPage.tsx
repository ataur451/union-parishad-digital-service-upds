import React, { useEffect, useState } from 'react';
import {
  fetchAdminUserDetail,
  fetchAdminUsers,
  fetchAdminStats,
  fetchAuditLogs,
  toggleUserStatus,
  updateUserRole,
} from '../services/api';
import type { AdminStats, AdminUserDetail, AuditLog, Role, User } from '../types/service';
import { AdminModerationPage } from './AdminModerationPage';
import { AdminExportButton } from './AdminExportButton';
import { AdminSecurityPage } from './AdminSecurityPage';

interface AdminDashboardProps {
  currentUser: User;
}

const USERS_PER_PAGE = 10;
type AdminTab = 'users' | 'records' | 'groups' | 'audit' | 'security';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ currentUser }) => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'banned'>('all');
  const [page, setPage] = useState(1);
  const [usersRefresh, setUsersRefresh] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userDetail, setUserDetail] = useState<AdminUserDetail | null>(null);
  const [userDetailLoading, setUserDetailLoading] = useState(false);
  const [userDetailError, setUserDetailError] = useState<string | null>(null);
  const [userDetailRefresh, setUserDetailRefresh] = useState(0);

  const prepareUsersLoad = () => {
    setUsersLoading(true);
    setUsersError(null);
  };

  const loadDashboard = async () => {
    try {
      const [statsData, auditData] = await Promise.all([
        fetchAdminStats(),
        fetchAuditLogs(),
      ]);
      setStats(statsData);
      setLogs(auditData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  useEffect(() => {
    let active = true;

    void fetchAdminUsers({
      search: searchQuery.trim() || undefined,
      role: roleFilter === 'all' ? undefined : roleFilter,
      status: statusFilter === 'all' ? undefined : statusFilter,
      offset: (page - 1) * USERS_PER_PAGE,
      limit: USERS_PER_PAGE,
    })
      .then(({ users: userData, total }) => {
        if (!active) return;
        setUsersError(null);
        setUsers(userData);
        setTotalUsers(total);
        const lastPage = Math.max(1, Math.ceil(total / USERS_PER_PAGE));
        if (page > lastPage) setPage(lastPage);
      })
      .catch((err: unknown) => {
        if (active) {
          setUsersError(err instanceof Error ? err.message : 'Could not load users.');
        }
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchQuery, roleFilter, statusFilter, page, usersRefresh]);

  useEffect(() => {
    if (!selectedUserId) return;

    let active = true;
    void fetchAdminUserDetail(selectedUserId)
      .then((detail) => {
        if (active) setUserDetail(detail);
      })
      .catch((err: unknown) => {
        if (active) {
          setUserDetailError(err instanceof Error ? err.message : 'Could not load user details.');
        }
      })
      .finally(() => {
        if (active) setUserDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedUserId, userDetailRefresh]);

  const closeUserDetails = () => {
    setSelectedUserId(null);
    setUserDetail(null);
    setUserDetailError(null);
    setUserDetailLoading(false);
  };

  const showUserDetails = (target: User) => {
    const targetId = String(target.id);
    if (selectedUserId === targetId) {
      closeUserDetails();
      return;
    }

    setSelectedUserId(targetId);
    setUserDetail(null);
    setUserDetailError(null);
    setUserDetailLoading(true);
  };

  const changeRole = async (target: User) => {
    const role: Role = target.role === 'admin' ? 'user' : 'admin';
    setBusyUserId(String(target.id));
    setError(null);
    setSuccess(null);
    try {
      await updateUserRole(target.id, role);
      setSuccess(`${target.full_name}'s role changed to ${role}.`);
      prepareUsersLoad();
      setUsersRefresh((refresh) => refresh + 1);
      if (selectedUserId === String(target.id)) {
        setUserDetailRefresh((refresh) => refresh + 1);
        setUserDetailLoading(true);
        setUserDetailError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change user role.');
    } finally {
      setBusyUserId(null);
    }
  };

  const toggleBan = async (target: User) => {
    setBusyUserId(String(target.id));
    setError(null);
    setSuccess(null);
    try {
      await toggleUserStatus(target.id);
      setSuccess(`${target.full_name} is now ${target.is_banned ? 'active' : 'banned'}.`);
      prepareUsersLoad();
      setUsersRefresh((refresh) => refresh + 1);
      if (selectedUserId === String(target.id)) {
        setUserDetailRefresh((refresh) => refresh + 1);
        setUserDetailLoading(true);
        setUserDetailError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update user status.');
    } finally {
      setBusyUserId(null);
    }
  };

  if (currentUser.role !== 'admin') return null;

  return (
    <div className="page-section">
      <div className="section-header">
        <h2>Admin Panel</h2>
        <p>System overview, user access, and recent security events.</p>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {success && <div className="alert-success">{success}</div>}
      {loading && <div className="loading-box">Loading admin dashboard...</div>}

      {stats && (
        <section aria-label="System statistics">
          <div className="services-grid">
            <div className="card-box">
              <p className="muted-text">Total Users</p>
              <h3>{stats.total_users}</h3>
            </div>
            <div className="card-box">
              <p className="muted-text">Total Applications</p>
              <h3>{stats.total_applications}</h3>
            </div>
            <div className="card-box">
              <p className="muted-text">Pending Applications</p>
              <h3>{stats.pending_applications}</h3>
            </div>
            <div className="card-box">
              <p className="muted-text">Active Sessions</p>
              <h3>{stats.active_sessions}</h3>
            </div>
          </div>
        </section>
      )}

      <nav className="admin-tabs" aria-label="Admin panel sections">
        {([
          ['users', 'Users'],
          ['records', 'Records'],
          ['groups', 'Groups'],
          ['audit', 'Audit Logs'],
          ['security', 'Security'],
        ] as const).map(([tab, label]) => (
          <button
            type="button"
            key={tab}
            className={`admin-tab ${activeTab === tab ? 'active' : ''}`}
            aria-current={activeTab === tab ? 'page' : undefined}
            onClick={() => setActiveTab(tab)}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === 'users' && <section>
        <div className="admin-section-heading">
          <div className="section-header">
            <h2>User Management</h2>
          </div>
          <AdminExportButton
            kind="users"
            filters={{
              search: searchQuery.trim() || undefined,
              role: roleFilter === 'all' ? undefined : roleFilter,
              is_banned: statusFilter === 'all' ? undefined : statusFilter === 'banned',
            }}
          />
        </div>
        <div className="card-box">
          <div className="filter-bar" aria-label="Filter users">
            <input
              type="search"
              aria-label="Search users by name or email"
              placeholder="Search name or email..."
              value={searchQuery}
              onChange={(event) => {
                prepareUsersLoad();
                setSearchQuery(event.target.value);
                setPage(1);
              }}
            />
            <select
              aria-label="Filter users by role"
              value={roleFilter}
              onChange={(event) => {
                prepareUsersLoad();
                setRoleFilter(event.target.value as 'all' | Role);
                setPage(1);
              }}
            >
              <option value="all">All roles</option>
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
            <select
              aria-label="Filter users by status"
              value={statusFilter}
              onChange={(event) => {
                prepareUsersLoad();
                setStatusFilter(event.target.value as 'all' | 'active' | 'banned');
                setPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="banned">Banned</option>
            </select>
          </div>
          {usersError && <div className="alert-error">{usersError}</div>}
          {selectedUserId && (
            <section className="user-detail-panel" aria-label="Selected user details">
              <div className="user-detail-heading">
                <h3>User Details</h3>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeUserDetails}
                >
                  Close
                </button>
              </div>
              {userDetailError && <div className="alert-error" role="alert">{userDetailError}</div>}
              {userDetailLoading ? (
                <div className="loading-box">Loading user details...</div>
              ) : userDetail ? (
                <>
                  <section className="card-box profile-card user-detail-summary">
                    <h4>{userDetail.user.full_name}</h4>
                    <dl className="user-detail-fields">
                      <div>
                        <dt>Email</dt>
                        <dd>{userDetail.user.email}</dd>
                      </div>
                      <div>
                        <dt>Role</dt>
                        <dd>{userDetail.user.role}</dd>
                      </div>
                      <div>
                        <dt>Status</dt>
                        <dd>
                          <span className={`badge ${userDetail.user.is_banned ? 'badge-danger' : 'badge-success'}`}>
                            {userDetail.user.is_banned ? 'Banned' : 'Active'}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt>Joined</dt>
                        <dd>{userDetail.user.created_at ? new Date(userDetail.user.created_at).toLocaleString() : '—'}</dd>
                      </div>
                      <div>
                        <dt>Last login</dt>
                        <dd>{userDetail.user.last_login_at ? new Date(userDetail.user.last_login_at).toLocaleString() : 'Never'}</dd>
                      </div>
                    </dl>
                  </section>
                  <div className="user-detail-grid">
                    <section className="card-box profile-card">
                      <div className="profile-card-heading">
                        <div>
                          <h3>Active Sessions ({userDetail.sessions.length})</h3>
                          <p>Currently active devices and browsers for this account.</p>
                        </div>
                      </div>
                      {userDetail.sessions.length === 0 ? (
                        <p className="session-empty">No active sessions found.</p>
                      ) : (
                        <ul className="session-list">
                          {userDetail.sessions.map((session) => (
                            <li className="session-item" key={session.id}>
                              <div className="session-details">
                                <strong>{session.user_agent || 'Unknown device'}</strong>
                                <span>Signed in {new Date(session.created_at).toLocaleString()}</span>
                                <span>IP: {session.ip_address || 'Unknown'}</span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                    <section className="card-box profile-card">
                      <div className="profile-card-heading">
                        <div>
                          <h3>Recent Activity</h3>
                          <p>Latest account audit events.</p>
                        </div>
                      </div>
                      {userDetail.audit_logs.length === 0 ? (
                        <p className="session-empty">No recent activity found.</p>
                      ) : (
                        <ul className="user-activity-list">
                          {userDetail.audit_logs.slice(0, 8).map((log) => (
                            <li key={log.id}>
                              <div className="user-activity-title">
                                <strong>{log.action.replace(/_/g, ' ')}</strong>
                                <time dateTime={log.created_at}>{new Date(log.created_at).toLocaleString()}</time>
                              </div>
                              {log.details && <p>{log.details}</p>}
                              {log.ip_address && <span>IP: {log.ip_address}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </div>
                </>
              ) : null}
            </section>
          )}
          <div className="table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((target) => {
                  const isSelf = target.id === currentUser.id;
                  const isBusy = busyUserId === String(target.id);
                  return (
                    <tr key={target.id}>
                      <td>{target.full_name}</td>
                      <td>{target.email}</td>
                      <td>{target.role}</td>
                      <td>
                        <span className={`badge ${target.is_banned ? 'badge-danger' : 'badge-success'}`}>
                          {target.is_banned ? 'Banned' : 'Active'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => showUserDetails(target)}
                          aria-expanded={selectedUserId === String(target.id)}
                        >
                          {selectedUserId === String(target.id) ? 'Hide details' : 'View details'}
                        </button>{' '}
                        <button
                          type="button"
                          className="btn-secondary"
                          disabled={isSelf || isBusy}
                          onClick={() => void changeRole(target)}
                        >
                          Make {target.role === 'admin' ? 'user' : 'admin'}
                        </button>{' '}
                        <button
                          type="button"
                          className="btn-danger-sm"
                          disabled={isSelf || isBusy || (target.role === 'admin' && !target.is_banned)}
                          onClick={() => void toggleBan(target)}
                        >
                          {target.is_banned ? 'Unban' : 'Ban'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {!usersLoading && users.length === 0 && (
                  <tr>
                    <td colSpan={5}>No users found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="user-pagination">
            <span aria-live="polite">
              {usersLoading
                ? 'Loading users...'
                : `Showing ${totalUsers === 0 ? 0 : (page - 1) * USERS_PER_PAGE + 1}-${Math.min(page * USERS_PER_PAGE, totalUsers)} of ${totalUsers} users`}
            </span>
            <div className="user-pagination-controls">
              <span>Page {page} of {Math.max(1, Math.ceil(totalUsers / USERS_PER_PAGE))}</span>
              <button
                type="button"
                className="btn-secondary"
                disabled={usersLoading || page <= 1}
                onClick={() => {
                  prepareUsersLoad();
                  setPage((currentPage) => currentPage - 1);
                }}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={usersLoading || page >= Math.ceil(totalUsers / USERS_PER_PAGE)}
                onClick={() => {
                  prepareUsersLoad();
                  setPage((currentPage) => currentPage + 1);
                }}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </section>}

      {(activeTab === 'records' || activeTab === 'groups') && (
        <AdminModerationPage key={activeTab} kind={activeTab} />
      )}

      {activeTab === 'audit' && <section>
        <div className="admin-section-heading">
          <div className="section-header">
            <h2>Recent Audit Logs</h2>
          </div>
          <AdminExportButton kind="audit-logs" />
        </div>
        <div className="card-box table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User Email</th>
                <th>Action</th>
                <th>Details</th>
                <th>IP Address</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>{log.user_email || 'Unknown'}</td>
                  <td><span className="badge badge-info">{log.action}</span></td>
                  <td>{log.details || '—'}</td>
                  <td>{log.ip_address || '—'}</td>
                  <td>{new Date(log.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={5}>No audit events found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>}

      {activeTab === 'security' && <AdminSecurityPage />}
    </div>
  );
};
