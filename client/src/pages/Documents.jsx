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
  const [newFiles, setNewFiles] = useState({});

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
      setMessage('Document uploaded and sent for review');
      setTitle('');
      setFile(null);
      loadDocuments();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Upload failed');
    }
  }

  async function submitNewVersion(documentId) {
    const f = newFiles[documentId];
    if (!f) {
      setIsError(true);
      setMessage('Choose a file first');
      return;
    }
    const form = new FormData();
    form.append('file', f);
    try {
      await api.post(`/documents/${documentId}/versions`, form);
      setIsError(false);
      setMessage('New version submitted for review');
      setNewFiles({ ...newFiles, [documentId]: null });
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
            {search
              ? `No documents match "${search}".`
              : 'No documents yet.'}
            {!search &&
              (canUpload
                ? ' Use the form above to upload the first one.'
                : ' A Knowledge Steward uploads documents here.')}
          </p>
        </div>
      )}

      {documents.map((d) => {
        const latest = d.versions[0];
        const lastReview = latest?.reviews?.[0];
        const expanded = openId === d.id;
        const needsFix = ['changes_requested', 'rejected'].includes(latest?.status);

        return (
          <div className="card" key={d.id}>
            <strong>{d.title}</strong>
            <div style={{ fontSize: 13, margin: '4px 0' }}>
              {d.documentType} | Latest version: v{latest?.versionNumber}
            </div>
            <span className={`badge ${latest?.status}`}>
              {latest?.status.replace('_', ' ')}
            </span>

            {canUpload && needsFix && lastReview && (
              <div
                style={{
                  marginTop: 10,
                  padding: 10,
                  borderRadius: 6,
                  background: '#fdf2e9',
                  border: '1px solid #e67e22',
                  fontSize: 13,
                }}
              >
                <strong>
                  {latest.status === 'rejected' ? 'Rejected' : 'Changes requested'} by{' '}
                  {lastReview.reviewer?.name}
                </strong>{' '}
                on {new Date(lastReview.reviewDate).toLocaleString('en-GB')}
                <div style={{ marginTop: 4 }}>
                  Note: {lastReview.comments || 'No note'}
                </div>
                <div style={{ marginTop: 4, color: '#52606d' }}>
                  Fix the issue and submit a corrected version below.
                </div>
              </div>
            )}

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
                        <span className={`badge ${v.status}`}>
                          {v.status.replace('_', ' ')}
                        </span>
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
                          {review.comments && <> (note: {review.comments})</>}
                        </div>
                      ) : (
                        <div style={{ marginTop: 2, color: '#d68910' }}>
                          Waiting for review
                        </div>
                      )}
                    </div>
                  );
                })}

                {canUpload && latest?.status === 'pending' && (
                  <p style={{ fontSize: 13, color: '#d68910', marginTop: 10 }}>
                    The latest version is waiting for review. You can upload a new
                    version after the reviewer decides.
                  </p>
                )}

                {canUpload && latest?.status !== 'pending' && (
                  <div style={{ marginTop: 10 }}>
                    <label style={{ fontSize: 13 }}>
                      {needsFix
                        ? 'Submit corrected version:'
                        : 'Upload a new revision:'}
                    </label>
                    <input
                      type="file"
                      onChange={(e) =>
                        setNewFiles({ ...newFiles, [d.id]: e.target.files[0] })
                      }
                      style={{ display: 'block', margin: '4px 0 8px' }}
                    />
                    <button onClick={() => submitNewVersion(d.id)}>
                      Submit for review
                    </button>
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