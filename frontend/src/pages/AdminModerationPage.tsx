import React, { useEffect, useState } from 'react';
import {
  bulkDeleteAdminGroups,
  bulkDeleteAdminRecords,
  fetchAdminModerationGroups,
  fetchAdminModerationRecords,
} from '../services/api';
import type { AdminModerationRecord, Group } from '../types/service';
import { AdminExportButton } from './AdminExportButton';

interface AdminModerationPageProps {
  kind: 'records' | 'groups';
}

const ITEMS_PER_PAGE = 10;

const recordCategories = [
  { value: 'birth-certificate', label: 'Birth certificate' },
  { value: 'death-certificate', label: 'Death certificate' },
  { value: 'trade-license', label: 'Trade license' },
  { value: 'character-certificate', label: 'Character certificate' },
  { value: 'citizen-certificate', label: 'Citizen certificate' },
  { value: 'inheritance-certificate', label: 'Inheritance certificate' },
];

export const AdminModerationPage: React.FC<AdminModerationPageProps> = ({ kind }) => {
  const isRecords = kind === 'records';
  const [records, setRecords] = useState<AdminModerationRecord[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const prepareListChange = () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    setSelectedIds(new Set());
  };

  useEffect(() => {
    let active = true;
    const handleError = (loadError: unknown) => {
      if (active) {
        setError(loadError instanceof Error ? loadError.message : 'Could not load moderation list.');
      }
    };
    const finishLoading = () => {
      if (active) setLoading(false);
    };

    if (isRecords) {
      void fetchAdminModerationRecords({
        search: search.trim() || undefined,
        status: status === 'all' ? undefined : status,
        serviceType: category === 'all' ? undefined : category,
        offset: (page - 1) * ITEMS_PER_PAGE,
        limit: ITEMS_PER_PAGE,
      })
        .then(({ records: result, total: resultTotal }) => {
          if (!active) return;
          setRecords(result);
          setTotal(resultTotal);
          const lastPage = Math.max(1, Math.ceil(resultTotal / ITEMS_PER_PAGE));
          if (page > lastPage) setPage(lastPage);
        })
        .catch(handleError)
        .finally(finishLoading);
    } else {
      void fetchAdminModerationGroups({
        search: search.trim() || undefined,
        offset: (page - 1) * ITEMS_PER_PAGE,
        limit: ITEMS_PER_PAGE,
      })
        .then(({ groups: result, total: resultTotal }) => {
          if (!active) return;
          setGroups(result);
          setTotal(resultTotal);
          const lastPage = Math.max(1, Math.ceil(resultTotal / ITEMS_PER_PAGE));
          if (page > lastPage) setPage(lastPage);
        })
        .catch(handleError)
        .finally(finishLoading);
    }

    return () => {
      active = false;
    };
  }, [isRecords, search, status, category, page, refresh]);

  const visibleIds = (isRecords ? records : groups).map((item) => item.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  const toggleVisibleSelection = (checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      visibleIds.forEach((id) => {
        if (checked) next.add(id);
        else next.delete(id);
      });
      return next;
    });
  };

  const toggleSelection = (id: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const deleteSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const itemName = isRecords ? 'records' : 'groups';
    if (!window.confirm(`Permanently delete ${ids.length} selected ${itemName}? This cannot be undone.`)) {
      return;
    }

    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const deleted = isRecords
        ? await bulkDeleteAdminRecords(ids)
        : await bulkDeleteAdminGroups(ids);
      setSelectedIds(new Set());
      setNotice(`${deleted} ${itemName} deleted.`);
      setLoading(true);
      setRefresh((current) => current + 1);
    } catch (deleteError: unknown) {
      setError(deleteError instanceof Error ? deleteError.message : `Could not delete selected ${itemName}.`);
    } finally {
      setDeleting(false);
    }
  };

  const pageCount = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));

  return (
    <section className="admin-moderation">
      <div className="admin-section-heading">
        <header className="section-header">
          <h2>{isRecords ? 'Records Moderation' : 'Groups Moderation'}</h2>
          <p>
            {isRecords
              ? 'Filter citizen records and review selected items for moderation.'
              : 'Find and moderate groups managed in the system.'}
          </p>
        </header>
        <AdminExportButton
          kind={isRecords ? 'applications' : 'groups'}
          filters={isRecords
            ? {
                search: search.trim() || undefined,
                status: status === 'all' ? undefined : status,
                service_type: category === 'all' ? undefined : category,
              }
            : { search: search.trim() || undefined }}
        />
      </div>

      {error && <div className="alert-error" role="alert">{error}</div>}
      {notice && <div className="alert-success" role="status">{notice}</div>}

      <div className="card-box">
        <div className="filter-bar" aria-label={`${isRecords ? 'Record' : 'Group'} filters`}>
          <input
            type="search"
            aria-label={isRecords ? 'Search records by applicant or NID' : 'Search groups by name'}
            placeholder={isRecords ? 'Search applicant or NID...' : 'Search group name...'}
            value={search}
            onChange={(event) => {
              prepareListChange();
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          {isRecords && (
            <>
              <select
                aria-label="Filter records by status"
                value={status}
                onChange={(event) => {
                  prepareListChange();
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="under-review">Under review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
              <select
                aria-label="Filter records by category"
                value={category}
                onChange={(event) => {
                  prepareListChange();
                  setCategory(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All categories</option>
                {recordCategories.map((recordCategory) => (
                  <option key={recordCategory.value} value={recordCategory.value}>
                    {recordCategory.label}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        <div className="bulk-action-toolbar" aria-live="polite">
          <label className="select-page-control">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              disabled={loading || deleting || visibleIds.length === 0}
              onChange={(event) => toggleVisibleSelection(event.target.checked)}
            />
            Select page
          </label>
          <span>{selectedIds.size} selected</span>
          <button
            type="button"
            className="btn-danger-sm"
            disabled={selectedIds.size === 0 || loading || deleting}
            onClick={() => void deleteSelected()}
          >
            {deleting ? 'Deleting...' : `Delete Selected (${selectedIds.size})`}
          </button>
        </div>

        <div className="table-responsive">
          {isRecords ? (
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Select</th>
                  <th scope="col">Applicant</th>
                  <th scope="col">NID</th>
                  <th scope="col">Category</th>
                  <th scope="col">Status</th>
                  <th scope="col">Created</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select record for ${record.applicant_name}`}
                        checked={selectedIds.has(record.id)}
                        disabled={loading || deleting}
                        onChange={(event) => toggleSelection(record.id, event.target.checked)}
                      />
                    </td>
                    <td>{record.applicant_name}</td>
                    <td>{record.nid_number}</td>
                    <td>{recordCategories.find((item) => item.value === record.service_type)?.label ?? record.service_type}</td>
                    <td><span className="badge badge-info">{record.status.replace(/-/g, ' ')}</span></td>
                    <td>{new Date(record.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
                {!loading && records.length === 0 && (
                  <tr><td colSpan={6}>No records found.</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Select</th>
                  <th scope="col">Group</th>
                  <th scope="col">Description</th>
                  <th scope="col">Owner ID</th>
                  <th scope="col">Created</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <tr key={group.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select group ${group.name}`}
                        checked={selectedIds.has(group.id)}
                        disabled={loading || deleting}
                        onChange={(event) => toggleSelection(group.id, event.target.checked)}
                      />
                    </td>
                    <td>{group.name}</td>
                    <td>{group.description || '—'}</td>
                    <td>{group.owner_id}</td>
                    <td>{new Date(group.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
                {!loading && groups.length === 0 && (
                  <tr><td colSpan={5}>No groups found.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="user-pagination">
          <span aria-live="polite">
            {loading
              ? 'Loading...'
              : `Showing ${total === 0 ? 0 : (page - 1) * ITEMS_PER_PAGE + 1}-${Math.min(page * ITEMS_PER_PAGE, total)} of ${total}`}
          </span>
          <div className="user-pagination-controls">
            <span>Page {page} of {pageCount}</span>
            <button
              type="button"
              className="btn-secondary"
              disabled={loading || page <= 1}
              onClick={() => {
                prepareListChange();
                setPage((currentPage) => currentPage - 1);
              }}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={loading || page >= pageCount}
              onClick={() => {
                prepareListChange();
                setPage((currentPage) => currentPage + 1);
              }}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
