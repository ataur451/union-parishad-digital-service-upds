import React, { useState } from 'react';
import { downloadAdminCsv } from '../services/api';
import type { AdminCsvKind } from '../services/api';

interface AdminExportButtonProps {
  kind: AdminCsvKind;
  filters?: Record<string, string | boolean | undefined>;
}

export const AdminExportButton: React.FC<AdminExportButtonProps> = ({ kind, filters }) => {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportCsv = async () => {
    setExporting(true);
    setError(null);
    try {
      await downloadAdminCsv(kind, filters);
    } catch (exportError: unknown) {
      setError(exportError instanceof Error ? exportError.message : 'Could not export CSV.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="admin-export-control">
      <button
        type="button"
        className="btn-secondary"
        onClick={() => void exportCsv()}
        disabled={exporting}
      >
        {exporting ? 'Preparing CSV...' : 'Export CSV'}
      </button>
      {error && <span className="admin-export-error" role="alert">{error}</span>}
    </div>
  );
};
