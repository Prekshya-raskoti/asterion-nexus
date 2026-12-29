const ROLE_INFO = {
  admin: {
    title: 'Administrator',
    can: ['Full access to all areas', 'Review, book, approve and inspect as needed'],
  },
  engineer: {
    title: 'Engineer',
    can: ['Search and view documents', 'Request a procedure exception', 'Record inspections and upload evidence'],
  },
  steward: {
    title: 'Knowledge Steward',
    can: ['Upload documents and new versions', 'View document status'],
  },
  reviewer: {
    title: 'Reviewer',
    can: ['See pending document versions', 'Approve, reject or request changes'],
  },
  manager: {
    title: 'Project Manager',
    can: ['Approve or reject exception requests', 'Search and book specialists', 'View inspection records'],
  },
  specialist: {
    title: 'Specialist',
        can: [
      'View documents',
      'Keep your qualifications and availability up to date in My Profile',
      'Managers can only book you when your qualifications are valid and you are available',
    ],
  },
  client: {
    title: 'Client Representative',
    can: ['View documents', 'View inspection records and evidence'],
  },
};

export default function Home({ user, go }) {
  const info = ROLE_INFO[user.role] || { title: user.role, can: [] };
  return (
    <div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Welcome, {user.name}</h3>
        <p>
          Your role: <strong>{info.title}</strong>
        </p>
        <p>What you can do here:</p>
        <ul>
          {info.can.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <button onClick={() => go('documents')}>Go to Documents</button>
      </div>
    </div>
  );
}