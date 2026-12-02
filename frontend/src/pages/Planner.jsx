import { apiUrl } from '../services/api';
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';
import { FiCalendar, FiCheckSquare, FiSquare, FiTrash2, FiPlus } from 'react-icons/fi';

function getCountdownLabel(dueDate) {
  if (!dueDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return { text: 'Today', urgent: true };
  if (diffDays === 1) return { text: 'Tomorrow', urgent: true };
  if (diffDays > 1 && diffDays <= 7) return { text: `${diffDays} days left`, urgent: true };
  if (diffDays > 7) return { text: `${diffDays} days left`, urgent: false };
  return { text: `${Math.abs(diffDays)}d overdue`, urgent: true };
}

const Planner = () => {
  const { currentUser } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState('all');

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [kind, setKind] = useState('task');
  const [dueDate, setDueDate] = useState('');

  const fetchItems = useCallback(async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl('/planner'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to load your study planner.');
      const data = await response.json();
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Planner load error:', err);
      setError(err.message || 'Unable to load study planner.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleAdd = async (e) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || trimmed.length > 200) {
      setError('Please enter a title (1–200 characters).');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl('/planner'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: trimmed,
          subject: subject.trim(),
          kind,
          dueDate,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to add item.');

      setItems((prev) => [data, ...prev]);
      setTitle('');
      setSubject('');
      setDueDate('');
    } catch (err) {
      setError(err.message || 'Failed to add item.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item) => {
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl(`/planner/${item.id}`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ completed: !item.completed }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to update item.');
      setItems((prev) => prev.map((entry) => (entry.id === item.id ? data : entry)));
    } catch (err) {
      setError(err.message || 'Failed to update item.');
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl(`/planner/${id}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to delete item.');
      setItems((prev) => prev.filter((entry) => entry.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete item.');
    }
  };

  const upcomingExams = items.filter((item) => item.kind === 'exam' && !item.completed);
  const completedCount = items.filter((item) => item.completed).length;
  const pendingCount = items.length - completedCount;

  const filteredItems = items.filter((item) => {
    if (filter === 'exams') return item.kind === 'exam';
    if (filter === 'tasks') return item.kind === 'task';
    if (filter === 'pending') return !item.completed;
    return true;
  });

  if (loading) return <LoadingSpinner label="Loading study planner…" />;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[calc(100vh-140px)]">
      <div className="mb-8 text-center">
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Study Planner &amp; Exam Countdown</h1>
        <p className="text-slate-300">Track assignments, revision goals, and upcoming exam dates in one place.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="glass p-5 rounded-2xl text-center">
          <p className="text-xs uppercase tracking-wider text-slate-300 mb-1">Upcoming Exams</p>
          <p className="text-3xl font-extrabold text-purple-300">{upcomingExams.length}</p>
        </div>
        <div className="glass p-5 rounded-2xl text-center">
          <p className="text-xs uppercase tracking-wider text-slate-300 mb-1">Pending Tasks</p>
          <p className="text-3xl font-extrabold text-blue-400">{pendingCount}</p>
        </div>
        <div className="glass p-5 rounded-2xl text-center">
          <p className="text-xs uppercase tracking-wider text-slate-300 mb-1">Completed</p>
          <p className="text-3xl font-extrabold text-green-400">{completedCount}</p>
        </div>
      </div>

      <div className="mb-6">
        <ErrorBanner message={error} onRetry={fetchItems} />
      </div>

      <form onSubmit={handleAdd} noValidate className="glass p-5 sm:p-6 rounded-2xl mb-8 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <FiPlus aria-hidden="true" /> Add Study Task or Exam
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2 lg:col-span-2">
            <label htmlFor="planner-title" className="block text-xs font-medium text-slate-300 mb-1">
              Task or Exam Title
            </label>
            <input
              id="planner-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. DBMS Mid-1 Exam or Revise Trees"
              className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2 text-white placeholder-slate-400"
            />
          </div>
          <div>
            <label htmlFor="planner-subject" className="block text-xs font-medium text-slate-300 mb-1">
              Subject (optional)
            </label>
            <input
              id="planner-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. DBMS"
              className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2 text-white placeholder-slate-400"
            />
          </div>
          <div>
            <label htmlFor="planner-kind" className="block text-xs font-medium text-slate-300 mb-1">
              Type
            </label>
            <select
              id="planner-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2 text-white [&>option]:bg-slate-900 [&>option]:text-white"
            >
              <option value="task">Study Task</option>
              <option value="exam">Exam Countdown</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-4">
          <div className="w-full sm:w-56">
            <label htmlFor="planner-date" className="block text-xs font-medium text-slate-300 mb-1">
              Target Date (optional)
            </label>
            <input
              id="planner-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2 text-white"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-semibold rounded-xl transition-all disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Add to Planner'}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Filter planner items">
        {[
          { id: 'all', label: 'All' },
          { id: 'exams', label: 'Exams' },
          { id: 'tasks', label: 'Tasks' },
          { id: 'pending', label: 'Pending' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            aria-pressed={filter === tab.id}
            className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              filter === tab.id
                ? 'bg-blue-600 text-white'
                : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/15'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          icon="📅"
          title="No planner items here"
          description="Add a study task or upcoming exam above to keep your semester organized."
        />
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const countdown = getCountdownLabel(item.dueDate);
            return (
              <div
                key={item.id}
                className={`glass p-4 sm:p-5 rounded-xl flex items-center justify-between gap-3 ${
                  item.completed ? 'opacity-70' : ''
                }`}
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleToggle(item)}
                    aria-label={item.completed ? `Mark ${item.title} as pending` : `Mark ${item.title} as complete`}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-blue-400 hover:text-blue-300 rounded-lg shrink-0"
                  >
                    {item.completed ? (
                      <FiCheckSquare size={22} className="text-green-400" aria-hidden="true" />
                    ) : (
                      <FiSquare size={22} aria-hidden="true" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${
                          item.kind === 'exam'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                            : 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                        }`}
                      >
                        {item.kind === 'exam' ? 'Exam' : 'Task'}
                      </span>
                      {item.subject && (
                        <span className="text-xs px-2 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10">
                          {item.subject}
                        </span>
                      )}
                      {countdown && !item.completed && (
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded ${
                            countdown.urgent
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-white/5 text-slate-300'
                          }`}
                        >
                          {countdown.text}
                        </span>
                      )}
                    </div>
                    <p className={`text-base font-semibold text-white ${item.completed ? 'line-through' : ''}`}>
                      {item.title}
                    </p>
                    {item.dueDate && (
                      <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                        <FiCalendar aria-hidden="true" /> {item.dueDate}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label={`Delete ${item.title}`}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-red-300 hover:text-white hover:bg-red-500/20 rounded-lg shrink-0 transition-colors"
                >
                  <FiTrash2 size={18} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Planner;
