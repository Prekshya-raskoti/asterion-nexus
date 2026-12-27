import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Documents({ user }) {
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState('Procedure');
  const [file, setFile] = useState(null);

  const canUpload = ['steward', 'admin'].includes(user.role);

  async function loadDocuments() {
    try {
      const res = await api.get('/documents', { params: { search } });
      setDocuments(res.data);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Failed to load documents');
    }
  }

  useEffect(() => {
    loadDocuments();
  }, []);

  async function handleUpload() {
    if (!title || !file) {
      setIsError(true);
      setMessage('Title and file are required');
      return;
    }
    const form = new FormData();
    form.append('title', title);
    form.append('documentType', documentType);
    form.append('projectId', 1);
    form.append('file', file);

    try {
      await api.post('/documents', form);
      setIsError(false);
      setMessage('Document uploaded');
      setTitle('');
      setFile(null);
      loadDocuments();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Upload failed');
    }
  }

  return (
    <div>
      <h3>Documents</h3>

      <div style={{ marginBottom: 12 }}>
        <input
          placeholder="Search by title"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginRight: 8 }}
        />
        <button onClick={loadDocuments}>Search</button>
      </div>

      {message && (
        <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>
      )}

      {canUpload && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Upload a new document</h4>
          <input
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ display: 'block', marginBottom: 8 }}
          />
          <input
            type="file"
            onChange={(e) => setFile(e.target.files[0])}
            style={{ display: 'block', marginBottom: 8 }}
          />
          <button onClick={handleUpload}>Upload</button>
        </div>
      )}

      {documents.length === 0 && <p>No documents yet.</p>}

      {documents.map((d) => (
        <div className="card" key={d.id}>
          <strong>{d.title}</strong>
          <div style={{ fontSize: 13, margin: '4px 0' }}>
            {d.documentType} | Latest version: v{d.versions[0]?.versionNumber}
          </div>
          <span className={`badge ${d.versions[0]?.status}`}>
            {d.versions[0]?.status}
          </span>
        </div>
      ))}
    </div>
  );
}