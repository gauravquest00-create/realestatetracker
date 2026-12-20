'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { projectApi } from '../../../services/api/projectApi';
import { useToast } from '../../../contexts/ToastContext';
import StatusBadge from '../../../components/common/StatusBadge';
import Modal from '../../../components/common/Modal';
import EmptyState from '../../../components/common/EmptyState';
import '../prospects/prospects.css';
import './projects.css';

export default function ProjectsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '', developer: '', location: '', microMarket: '', priceRange: '',
    sizeRange: '', possessionStatus: 'Under Construction', commissionPercent: 2, description: '',
  });

  const load = useCallback(async () => {
    const res = await projectApi.list().catch(() => ({ data: { items: [] } }));
    setItems(res.data.items || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await projectApi.create(form);
      showToast('Project added.', 'success');
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <h1>Projects</h1>
          <p>Maintain inventory details, price ranges, and commission structures for active developments.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16} /> Add Project</button>
      </div>

      {items.length === 0 ? (
        <div className="card"><EmptyState title="No projects added" description="Add real estate projects to link them with prospects and deals." /></div>
      ) : (
        <div className="projects-cards">
          {items.map((p) => (
            <div key={p._id} className="card project-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="table-code">{p.projectCode}</span>
                <StatusBadge value={p.status} />
              </div>
              <h3>{p.name}</h3>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{p.location} {p.developer ? `• ${p.developer}` : ''}</div>
              <div style={{ fontSize: 13 }}><strong>Price:</strong> {p.priceRange || '—'} • <strong>Sizes:</strong> {p.sizeRange || '—'}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Possession: {p.possessionStatus} • Commission: {p.commissionPercent}%</div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
                <button type="button" className="icon-action-btn danger" onClick={async () => { await projectApi.remove(p._id); load(); }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Add Project" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-grid-2">
            <div className="form-field"><label>Project Name *</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="form-field"><label>Developer</label><input className="input" value={form.developer} onChange={(e) => setForm({ ...form, developer: e.target.value })} /></div>
            <div className="form-field"><label>Location *</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required /></div>
            <div className="form-field"><label>Price Range</label><input className="input" value={form.priceRange} onChange={(e) => setForm({ ...form, priceRange: e.target.value })} placeholder="₹40L – ₹95L" /></div>
            <div className="form-field"><label>Size Range</label><input className="input" value={form.sizeRange} onChange={(e) => setForm({ ...form, sizeRange: e.target.value })} placeholder="120–180 sq yd" /></div>
            <div className="form-field"><label>Commission (%)</label><input className="input" type="number" step="0.1" value={form.commissionPercent} onChange={(e) => setForm({ ...form, commissionPercent: e.target.value })} /></div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Project</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
