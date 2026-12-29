import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Inspections({ user }) {
  const [procedures, setProcedures] = useState([]);
  const [procedureVersionId, setProcedureVersionId] = useState('');
  const [inspectionDate, setInspectionDate] = useState('');
  const [findings, setFindings] = useState('');
  const [file, setFile] = useState(null);
  const [lastId, setLastId] = useState(null);
  const [viewId, setViewId] = useState('');
  const [record, setRecord] = useState(null);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const canRecord = ['engineer', 'admin'].includes(user.role);

  useEffect(() => {
    api.get('/procedures').then((r) => setProcedures(r.data)).catch(() => {});
  }, []);

  function fail(err, fallback) {
    setIsError(true);
    setMessage(err.response?.data?.message || fallback);
  }

  async function saveRecord() {
    if (!procedureVersionId || !inspectionDate || findings.trim().length < 3) {
      setIsError(true);
      setMessage('Procedure, date and findings are required');
      return;
    }
    try {
      const res = await api.post('/inspections', {
        projectId: 1,
        procedureVersionId: Number(procedureVersionId),
        inspectionDate,
        findings,
      });
      setLastId(res.data.id);
      setIsError(false);
      setMessage(`Inspection #${res.data.id} recorded. You can now upload evidence.`);
      setFindings('');
    } catch (err) {
      fail(err, 'Could not save inspection');
    }
  }

  async function uploadEvidence() {
    if (!lastId || !file) {
      setIsError(true);
      setMessage('Record an inspection and choose a file first');
      return;
    }
    const form = new FormData();
    form.append('description', 'Inspection evidence');
    form.append('file', file);
    try {
      await api.post(`/inspections/${lastId}/evidence`, form);
      setIsError(false);
      setMessage(`Evidence uploaded to inspection #${lastId}`);
      setFile(null);
    } catch (err) {
      fail(err, 'Upload failed');
    }
  }

  async function view() {
    if (!viewId) {
      setIsError(true);
      setMessage('Enter an inspection ID');
      return;
    }
    try {
      const res = await api.get(`/inspections/${viewId}`);
      setRecord(res.data);
      setMessage('');
    } catch (err) {
      setRecord(null);
      fail(err, 'Could not load inspection');
    }
  }

  return (
    <div>
      <h3>Inspections</h3>
      {message && <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>}

      {canRecord && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Record inspection</h4>
          {procedures.length === 0 ? (
            <p style={{ margin: 0 }}>
              There are no approved procedures yet. An inspection must use an
              approved procedure version, so ask a Knowledge Steward to create one.
            </p>
          ) : (
            <>
              <select
                value={procedureVersionId}
                onChange={(e) => setProcedureVersionId(e.target.value)}
                style={{ display: 'block', marginBottom: 8 }}
              >
                <option value="">Select approved procedure</option>
                {procedures.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.location})
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={inspectionDate}
                onChange={(e) => setInspectionDate(e.target.value)}
                style={{ display: 'block', marginBottom: 8 }}
              />
              <input
                placeholder="Findings"
                value={findings}
                onChange={(e) => setFindings(e.target.value)}
                style={{ display: 'block', marginBottom: 8, width: '100%' }}
              />
              <button onClick={saveRecord}>Save inspection</button>

              {lastId && (
                <div style={{ marginTop: 14 }}>
                  <input
                    type="file"
                    onChange={(e) => setFile(e.target.files[0])}
                    style={{ display: 'block', marginBottom: 8 }}
                  />
                  <button onClick={uploadEvidence}>Upload evidence</button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="card">
        <h4 style={{ marginTop: 0 }}>View inspection record</h4>
        <input
          type="number"
          placeholder="Inspection ID"
          value={viewId}
          onChange={(e) => setViewId(e.target.value)}
          style={{ marginRight: 8 }}
        />
        <button onClick={view}>View</button>

        {record && (
          <div style={{ marginTop: 12, fontSize: 14 }}>
            <div><strong>Findings:</strong> {record.findings}</div>
            <div><strong>Date:</strong> {record.inspectionDate.slice(0, 10)}</div>
            <div><strong>Recorded by:</strong> {record.recordedBy.name}</div>
            <div><strong>Procedure used:</strong> {record.procedureVersion.name}</div>
            <div>
              <strong>Evidence files:</strong>{' '}
              {record.evidence.length === 0 ? 'None uploaded (missing)' : record.evidence.length}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}