import { apiUrl } from '../services/api';
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import ResourceCard from '../components/ResourceCard';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const Dashboard = () => {
  const { currentUser } = useAuth();
  const [recommended, setRecommended] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [plannerItems, setPlannerItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const recPromise = fetch(apiUrl('/resources/recommended'));
      const token = currentUser ? await currentUser.getIdToken() : '';
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const [recRes, bmRes, planRes] = await Promise.all([
        recPromise,
        token ? fetch(apiUrl('/users/bookmarks'), { headers }) : Promise.resolve(null),
        token ? fetch(apiUrl('/planner'), { headers }) : Promise.resolve(null),
      ]);

      if (!recRes.ok) throw new Error('Unable to load recommended resources.');
      setRecommended(await recRes.json());

      if (bmRes?.ok) setBookmarks(await bmRes.json());
      if (planRes?.ok) setPlannerItems(await planRes.json());
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleRemoveBookmark = async (resourceId) => {
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch(apiUrl(`/users/bookmarks/${resourceId}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setBookmarks((prev) => prev.filter((item) => item.id !== resourceId));
      }
    } catch (err) {
      console.error('Error removing bookmark:', err);
    }
  };

  const pendingTasks = plannerItems.filter((item) => !item.completed);
  const nextExam = pendingTasks.find((item) => item.kind === 'exam');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 min-h-[calc(100vh-140px)]">
      <div className="mb-10 text-center">
        <h1 className="text-3xl sm:text-5xl font-black text-white mb-3 tracking-tight uppercase">
          Study Control Center
        </h1>
        <p className="text-slate-300 font-medium tracking-wider uppercase text-xs sm:text-sm">
          User: <span className="text-white font-bold">{currentUser?.name}</span> | Role:{' '}
          <span className="text-blue-400 font-semibold">{currentUser?.role}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
        <Link to="/branches" className="glass p-6 sm:p-8 rounded-3xl group border border-white/10 hover:border-blue-400/40 transition-all">
          <div className="text-4xl mb-4 p-3.5 bg-blue-500/10 rounded-2xl inline-block" aria-hidden="true">
            📚
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Academic Branches</h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            Browse notes, presentations, past papers, and lectures by department.
          </p>
        </Link>

        <Link to="/library" className="glass p-6 sm:p-8 rounded-3xl group border border-white/10 hover:border-blue-400/40 transition-all">
          <div className="text-4xl mb-4 p-3.5 bg-purple-500/10 rounded-2xl inline-block" aria-hidden="true">
            🔍
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Resource Library</h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            Search the full collection across subjects and filter by material type.
          </p>
        </Link>

        <Link to="/planner" className="glass p-6 sm:p-8 rounded-3xl group border border-white/10 hover:border-purple-400/40 transition-all">
          <div className="text-4xl mb-4 p-3.5 bg-amber-500/10 rounded-2xl inline-block" aria-hidden="true">
            📅
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Study Planner</h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            {nextExam
              ? `Next exam: ${nextExam.title}${nextExam.dueDate ? ` (${nextExam.dueDate})` : ''}`
              : `${pendingTasks.length} pending study task${pendingTasks.length === 1 ? '' : 's'}. Track exams & tasks.`}
          </p>
        </Link>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your study center…" />
      ) : error ? (
        <div className="mt-10">
          <ErrorBanner message={error} onRetry={fetchDashboardData} />
        </div>
      ) : (
        <>
          <section className="mt-14" aria-labelledby="saved-heading">
            <div className="flex items-center justify-between mb-6 gap-4">
              <h2 id="saved-heading" className="text-lg sm:text-xl font-bold text-white uppercase tracking-wider flex items-center gap-3">
                <span className="w-8 h-[2px] bg-purple-400/60" aria-hidden="true" />
                Saved Materials ({bookmarks.length})
              </h2>
              <Link to="/library" className="text-sm font-semibold text-blue-400 hover:text-blue-300 min-h-[44px] inline-flex items-center">
                Browse more →
              </Link>
            </div>

            {bookmarks.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {bookmarks.map((resource) => (
                  <div key={resource.id} className="relative">
                    <ResourceCard resource={resource} />
                    <button
                      type="button"
                      onClick={() => handleRemoveBookmark(resource.id)}
                      aria-label={`Remove ${resource.title} from saved materials`}
                      className="mt-2 w-full min-h-[44px] text-xs font-semibold text-slate-300 hover:text-red-300 bg-white/5 hover:bg-red-500/15 border border-white/10 rounded-lg transition-colors"
                    >
                      Remove Bookmark
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="🔖"
                title="No saved materials yet"
                description="Open any resource and tap Save to bookmark it here for quick revision."
              />
            )}
          </section>

          <section className="mt-14" aria-labelledby="recommended-heading">
            <div className="flex items-center justify-between mb-6">
              <h2 id="recommended-heading" className="text-lg sm:text-xl font-bold text-white uppercase tracking-wider flex items-center gap-3">
                <span className="w-8 h-[2px] bg-blue-400/60" aria-hidden="true" />
                Recommended Resources
              </h2>
            </div>

            {recommended.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {recommended.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon="✨"
                title="No recommendations yet"
                description="Uploaded resources will appear here once materials are added and rated."
              />
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default Dashboard;
