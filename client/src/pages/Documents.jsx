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
  const [openId, setOpenId] = useState(null);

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

  async function uploadNewVersion(documentId, newFile) {
    if (!newFile) return;
    const form = new FormData();
    form.append('file', newFile);
    try {
      await api.post(`/documents/${documentId}/versions`, form);
      setIsError(false);
      setMessage('New version uploaded (pending review)');
      loadDocuments();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Version upload failed');
    }
  }

  async function download(version) {
    try {
      const res = await api.get(`/documents/versions/${version.id}/file`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      // file naam ko agadi ko timestamp hataune
      a.download = version.filePath.replace(/^\d+-/, '');
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setIsError(true);
      setMessage('File not available. It may have been removed from the server.');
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
          <h4 style={{ marginTop: 0 }}>Upload new document</h4>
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

      {documents.length === 0 && (
        <div className="card">
          <p style={{ margin: 0 }}>
            No documents yet.
            {canUpload
              ? ' Use the form above to upload the first one.'
              : ' A Knowledge Steward uploads documents here.'}
          </p>
        </div>
      )}

      {documents.map((d) => {
        const latest = d.versions[0];
        const expanded = openId === d.id;
        return (
          <div className="card" key={d.id}>
            <strong>{d.title}</strong>
            <div style={{ fontSize: 13, margin: '4px 0' }}>
              {d.documentType} | Latest version: v{latest?.versionNumber}
            </div>
            <span className={`badge ${latest?.status}`}>{latest?.status}</span>

            <div style={{ marginTop: 10 }}>
              <button onClick={() => setOpenId(expanded ? null : d.id)}>
                {expanded ? 'Hide versions' : `Show versions (${d.versions.length})`}
              </button>
            </div>

            {expanded && (
              <div style={{ marginTop: 10 }}>
                {d.versions.map((v) => {
                  const review = v.reviews?.[0];
                  return (
                    <div
                      key={v.id}
                      style={{
                        padding: '8px 0',
                        borderTop: '1px solid #e4e7eb',
                        fontSize: 13,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>v{v.versionNumber}</strong>
                        <span className={`badge ${v.status}`}>{v.status}</span>
                        <button onClick={() => download(v)}>Download</button>
                      </div>

                      <div style={{ color: '#52606d', marginTop: 4 }}>
                        Uploaded by {v.createdBy?.name} on{' '}
                        {new Date(v.createdAt).toLocaleString('en-GB')}
                      </div>

                      {review ? (
                        <div style={{ marginTop: 2 }}>
                          {review.decision.replace('_', ' ')} by{' '}
                          <strong>{review.reviewer?.name}</strong> on{' '}
                          {new Date(review.reviewDate).toLocaleString('en-GB')}
                          {review.comments && <> (comment: {review.comments})</>}
                        </div>
                      ) : (
                        <div style={{ marginTop: 2, color: '#d68910' }}>
                          Waiting for review
                        </div>
                      )}
                    </div>
                  );
                })}

                {canUpload && (
                  <div style={{ marginTop: 10 }}>
                    <label style={{ fontSize: 13 }}>Upload a new version:</label>
                    <input
                      type="file"
                      onChange={(e) => uploadNewVersion(d.id, e.target.files[0])}
                      style={{ display: 'block', marginTop: 4 }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}