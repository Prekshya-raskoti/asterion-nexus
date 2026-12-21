import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Documents({ user }) {
  const [documents, setDocuments] = useState([]);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState('Procedure');
  const [file, setFile] = useState(null);

  const canUpload = ['steward', 'admin'].includes(user.role);

  async function loadDocuments() {
    try {
      const res = await api.get('/documents', { params: { search } });
      setDocuments(res.data);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load documents');
    }
  }

  useEffect(() => {
    loadDocuments();
  }, []);

  async function handleUpload() {
    if (!title || !file) {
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
      setMessage('Document uploaded');
      setTitle('');
      setFile(null);
      loadDocuments();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Upload failed');
    }
  }

  return (
    <div>
      <h3>Documents</h3>

      <input
        placeholder="Search by title"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ padding: 8, marginRight: 8 }}
      />
      <button onClick={loadDocuments}>Search</button>

      {message && <p style={{ color: 'darkblue' }}>{message}</p>}

      {canUpload && (
        <div style={{ margin: '16px 0', padding: 12, border: '1px solid #ccc' }}>
          <h4>Upload new document</h4>
          <input
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ display: 'block', marginBottom: 8, padding: 8 }}
          />
          <input
            type="file"
            onChange={(e) => setFile(e.target.files[0])}
            style={{ display: 'block', marginBottom: 8 }}
          />
          <button onClick={handleUpload}>Upload</button>
        </div>
      )}

      <ul>
        {documents.map((d) => (
          <li key={d.id} style={{ marginBottom: 8 }}>
            <strong>{d.title}</strong> ({d.documentType}) - Latest: v
            {d.versions[0]?.versionNumber} [{d.versions[0]?.status}]
          </li>
        ))}
      </ul>
    </div>
  );
}