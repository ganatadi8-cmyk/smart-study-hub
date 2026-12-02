import { apiUrl } from '../services/api';
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const AdminDashboard = () => {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchData = useCallback(async () => {
    if (currentUser?.role !== 'Admin') {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };

      const [usersRes, resRes] = await Promise.all([
        fetch(apiUrl('/users'), { headers }),
        fetch(apiUrl('/resources')),
      ]);

      if (!usersRes.ok || !resRes.ok) {
        throw new Error('Failed to load admin data.');
      }

      setUsers(await usersRes.json());
      setResources(await resRes.json());
    } catch (err) {
      console.error('Error fetching admin data:', err);
      setError(err.message || 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRoleChange = async (user, nextRole) => {
    if (nextRole === user.role) return;
    setError('');
    setNotice('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl(`/users/${user.id}/role`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to update user role.');

      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, role: data.user.role } : u)));
      setNotice(`Updated ${user.name} (${user.email}) to ${nextRole}. They must sign in again to apply the new role.`);
    } catch (err) {
      setError(err.message || 'Failed to update user role.');
    }
  };

  const handleDeleteUser = async (id) => {
    if (window.confirm('Are you sure you want to permanently delete this user?')) {
      try {
        setError('');
        const token = await currentUser.getIdToken();
        const response = await fetch(apiUrl(`/users/${id}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          setUsers((prev) => prev.filter((u) => u.id !== id));
        } else {
          setError('Failed to delete user.');
        }
      } catch (err) {
        console.error('Error deleting user:', err);
        setError('Failed to delete user.');
      }
    }
  };

  const handleDeleteResource = async (id) => {
    if (window.confirm('Are you sure you want to delete this resource globally?')) {
      try {
        setError('');
        const token = await currentUser.getIdToken();
        const response = await fetch(apiUrl(`/resources/${id}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          setResources((prev) => prev.filter((r) => r.id !== id));
        } else {
          setError('Failed to delete resource.');
        }
      } catch (err) {
        console.error('Error deleting resource:', err);
        setError('Failed to delete resource.');
      }
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading admin overview…" />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8 text-center">
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Admin Control Panel</h1>
        <p className="text-slate-300">Manage user roles, moderation, and global study resources.</p>
      </div>

      <div className="mb-6 space-y-3">
        <ErrorBanner message={error} onRetry={fetchData} />
        {notice && (
          <div role="status" className="bg-green-500/15 text-green-300 p-4 rounded-xl border border-green-500/40 text-sm">
            {notice}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="glass p-5 sm:p-6 rounded-2xl relative" aria-label="User management">
          <h2 className="text-2xl font-bold text-white mb-5">User &amp; Role Management ({users.length})</h2>
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {users.map((user) => (
              <div
                key={user.id}
                className="bg-white/5 border border-white/10 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
              >
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-blue-400 truncate">{user.name}</h3>
                  <p className="text-sm text-slate-300 truncate">{user.email}</p>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded mt-2 inline-block ${
                      user.role === 'Admin'
                        ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                        : user.role === 'Faculty'
                          ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                          : 'bg-green-500/20 text-green-300 border border-green-500/40'
                    }`}
                  >
                    {user.role}
                  </span>
                </div>
                {user.id !== currentUser?.uid && (
                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                    <label htmlFor={`role-${user.id}`} className="sr-only">
                      Role for {user.name}
                    </label>
                    <select
                      id={`role-${user.id}`}
                      value={user.role}
                      onChange={(e) => handleRoleChange(user, e.target.value)}
                      className="min-h-[44px] bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-sm text-white [&>option]:bg-slate-900 [&>option]:text-white flex-1 sm:flex-none"
                    >
                      <option value="Student">Student</option>
                      <option value="Faculty">Faculty</option>
                      <option value="Admin">Admin</option>
                    </select>
                    {user.role !== 'Admin' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(user.id)}
                        className="min-h-[44px] text-red-300 hover:text-white bg-red-500/15 hover:bg-red-500/30 px-4 py-2 rounded-lg transition-colors border border-red-500/35 font-medium"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {users.length === 0 && <p className="text-slate-300 text-center py-4">No users found.</p>}
          </div>
        </section>

        <section className="glass p-5 sm:p-6 rounded-2xl relative" aria-label="Global resource management">
          <h2 className="text-2xl font-bold text-white mb-5">Global Resources ({resources.length})</h2>
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {resources.map((resource) => (
              <div
                key={resource.id}
                className="bg-white/5 border border-white/10 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
              >
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-purple-300 truncate">{resource.title}</h3>
                  <p className="text-sm text-slate-300">
                    {resource.branch} • {resource.subject} • {resource.type}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteResource(resource.id)}
                  className="min-h-[44px] text-red-300 hover:text-white bg-red-500/15 hover:bg-red-500/30 px-4 py-2 rounded-lg transition-colors border border-red-500/35 font-medium shrink-0"
                >
                  Delete
                </button>
              </div>
            ))}
            {resources.length === 0 && <p className="text-slate-300 text-center py-4">No resources found.</p>}
          </div>
        </section>
      </div>
    </div>
  );
};

export default AdminDashboard;
