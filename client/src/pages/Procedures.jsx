import { useState, useEffect } from 'react';
import api from '../api/api';

const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function Procedures({ user }) {
  const [procedures, setProcedures] = useState([]);
  const [approved, setApproved] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [documentVersionId, setDocumentVersionId] = useState('');
  const [name, setName] = useState('');
  const [equipment, setEquipment] = useState('');
  const [location, setLocation] = useState('');

  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const canCreate = ['steward', 'admin'].includes(user.role);

  async function load() {
    try {
      const p = await api.get('/procedures');
      setProcedures(p.data);

      if (canCreate) {
        const d = await api.get('/documents');
        const list = [];
        d.data.forEach((doc) => {
          doc.versions
            .filter((v) => v.status === 'approved')
            .forEach((v) => list.push({ id: v.id, label: `${doc.title} (v${v.versionNumber})` }));
        });
        setApproved(list);
      }
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Failed to load procedures');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (message) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [message]);

  async function create() {
    if (!documentVersionId || name.trim().length < 3 || !equipment.trim() || !location.trim()) {
      setIsError(true);
      setMessage('Choose an approved document and fill in name, equipment and location');
      return;
    }
    try {
      await api.post('/procedures', {
        documentVersionId: Number(documentVersionId),
        name,
        equipmentConfiguration: equipment,
        location,
      });
      setIsError(false);
      setMessage(`Procedure "${name}" created. Engineers can now select it for inspections and exceptions.`);
      setDocumentVersionId('');
      setName('');
      setEquipment('');
      setLocation('');
      setShowForm(false);
      load();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Could not create procedure');
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h3 style={{ margin: 0 }}>Procedures</h3>
        {canCreate && (
          <button onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Close' : 'Create procedure'}
          </button>
        )}
      </div>

      <p style={{ fontSize: 13, color: '#52606d' }}>
        A procedure is an approved document used for a specific location and equipment
        configuration. Inspections and exceptions can only use approved procedures.
      </p>

      {message && <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>}

      {canCreate && showForm && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Create a procedure variant</h4>
          {approved.length === 0 ? (
            <p style={{ margin: 0 }}>
              There are no approved document versions yet. A reviewer must approve a
              document first.
            </p>
          ) : (
            <>
              <select
                value={documentVersionId}
                onChange={(e) => setDocumentVersionId(e.target.value)}
                style={{ display: 'block', marginBottom: 8 }}
              >
                <option value="">Select approved document</option>
                {approved.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
              <input
                placeholder="Procedure name (e.g. Bridge Inspection - High pressure)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ display: 'block', marginBottom: 8, width: '100%' }}
              />
              <input
                placeholder="Equipment configuration (e.g. Standard, High pressure)"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                style={{ display: 'block', marginBottom: 8, width: '100%' }}
              />
              <input
                placeholder="Location (e.g. London, Manchester)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                style={{ display: 'block', marginBottom: 8, width: '100%' }}
              />
              <button className="btn-success" onClick={create}>
                Create procedure
              </button>
            </>
          )}
        </div>
      )}

      {loading && (
        <div className="card">
          <p style={{ margin: 0 }}>Loading...</p>
        </div>
      )}

      {!loading && procedures.length === 0 && (
        <div className="card">
          <p style={{ margin: 0 }}>
            No approved procedures yet.
            {canCreate ? ' Use "Create procedure" after a document is approved.' : ''}
          </p>
        </div>
      )}

      {procedures.map((p) => (
        <div className="card" key={p.id}>
          <strong>{p.name}</strong>
          <div className="detail-grid">
            <span className="k">Location</span>
            <span>{p.location}</span>
            <span className="k">Equipment</span>
            <span>{p.equipmentConfiguration}</span>
            <span className="k">Source document</span>
            <span>
              {p.documentVersion?.document?.title} (v{p.documentVersion?.versionNumber})
            </span>
            <span className="k">Created</span>
            <span>{fmtDate(p.createdAt)}</span>
          </div>
          <span className="badge approved">approved</span>
        </div>
      ))}
    </div>
  );
}