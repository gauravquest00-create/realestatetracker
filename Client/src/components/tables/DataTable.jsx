'use client';

import LoadingSkeleton from '../common/LoadingSkeleton';
import EmptyState from '../common/EmptyState';
import './DataTable.css';

export default function DataTable({ columns = [], rows = [], loading = false, emptyTitle, emptyDescription, emptyAction, rowKey = '_id' }) {
  if (loading) return <LoadingSkeleton rows={5} />;
  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  const actionCol = columns.find((c) => c.key === 'actions' || String(c.label || '').toLowerCase() === 'actions');
  const statusCol = columns.find((c) => c.key === 'status' || String(c.label || '').toLowerCase() === 'status');
  const primaryCols = columns.filter((c) => c !== actionCol && c !== statusCol);
  const codeCol = primaryCols[0];
  const titleCol = primaryCols[1];
  const metaCols = primaryCols.slice(2);

  return (
    <>
      {/* Desktop Table */}
      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key}>{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={row[rowKey] || idx}>
                {columns.map((col) => (
                  <td key={col.key}>
                    {col.render ? col.render(row) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Responsive Card List */}
      <div className="dt-mobile-cards">
        {rows.map((row, idx) => (
          <article key={row[rowKey] || idx} className="dt-mobile-card">
            <div className="dt-mobile-card-head">
              <div className="dt-mobile-card-title">
                {codeCol && (
                  <span className="dt-mobile-code">
                    {codeCol.render ? codeCol.render(row) : row[codeCol.key] ?? '—'}
                  </span>
                )}
                {titleCol && (
                  <span className="dt-mobile-name">
                    {titleCol.render ? titleCol.render(row) : row[titleCol.key] ?? '—'}
                  </span>
                )}
              </div>
              {statusCol && (
                <div className="dt-mobile-status">
                  {statusCol.render ? statusCol.render(row) : row[statusCol.key] ?? '—'}
                </div>
              )}
            </div>

            {metaCols.length > 0 && (
              <div className="dt-mobile-meta-grid">
                {metaCols.map((col) => (
                  <div key={col.key} className="dt-mobile-meta-item">
                    <span className="dt-mobile-meta-label">{col.label}</span>
                    <div className="dt-mobile-meta-val">
                      {col.render ? col.render(row) : row[col.key] ?? '—'}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {actionCol && (
              <div className="dt-mobile-card-actions">
                {actionCol.render ? actionCol.render(row) : null}
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
