import { apiUrl } from '../services/api';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import ResourceCard from '../components/ResourceCard';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const Dashboard = () => {
  const { currentUser } = useAuth();
  const [recommended, setRecommended] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRecommended = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('/resources/recommended'));
      if (!response.ok) throw new Error('Unable to load recommended resources.');
      const data = await response.json();
      setRecommended(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching recommended resources:', err);
      setError('Failed to load recommended resources.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommended();
  }, [currentUser]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 min-h-[calc(100vh-140px)]">
      <div className="mb-12 text-center">
        <h1 className="text-3xl sm:text-5xl font-black text-white mb-3 tracking-tight uppercase">
          Study Control Center
        </h1>
        <p className="text-slate-300 font-medium tracking-wider uppercase text-xs sm:text-sm">
          Student: <span className="text-white font-bold">{currentUser?.name}</span> | Status:{' '}
          <span className="text-green-400 font-semibold">Online</span>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 max-w-5xl mx-auto">
        <Link to="/branches" className="glass p-7 sm:p-9 rounded-3xl group border border-white/10 hover:border-blue-400/40 relative overflow-hidden transition-all">
          <div className="text-4xl mb-4 p-4 bg-blue-500/10 rounded-2xl inline-block" aria-hidden="true">
            📚
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">Academic Branches</h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Browse study materials organized by engineering department: notes, presentations, past papers, and lectures.
          </p>
        </Link>

        <Link to="/library" className="glass p-7 sm:p-9 rounded-3xl group border border-white/10 hover:border-blue-400/40 relative overflow-hidden transition-all">
          <div className="text-4xl mb-4 p-4 bg-purple-500/10 rounded-2xl inline-block" aria-hidden="true">
            🔍
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">Resource Library</h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Search the full collection across subjects, filter by resource type, and review community ratings.
          </p>
        </Link>
      </div>

      <section className="mt-16" aria-labelledby="recommended-heading">
        <div className="flex items-center justify-between mb-6">
          <h2 id="recommended-heading" className="text-lg sm:text-xl font-bold text-white uppercase tracking-wider flex items-center gap-3">
            <span className="w-8 h-[2px] bg-blue-400/60" aria-hidden="true" />
            Recommended Resources
          </h2>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading recommendations…" />
        ) : error ? (
          <ErrorBanner message={error} onRetry={fetchRecommended} />
        ) : recommended.length > 0 ? (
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
    </div>
  );
};

export default Dashboard;
