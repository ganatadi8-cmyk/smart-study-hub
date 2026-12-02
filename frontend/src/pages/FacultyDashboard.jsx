import { apiUrl } from '../services/api';
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ResourceCard from '../components/ResourceCard';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const FacultyDashboard = () => {
  const { currentUser } = useAuth();
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMyResources = useCallback(async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('/resources'));
      if (!response.ok) throw new Error('Failed to fetch resources');
      const allData = await response.json();
      setResources(allData.filter((res) => res.uploadedBy === currentUser.uid));
    } catch (err) {
      console.error('Error fetching resources:', err);
      setError(err.message || 'Failed to load your uploaded resources.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchMyResources();
  }, [fetchMyResources]);

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this resource?')) {
      try {
        setError('');
        const token = await currentUser.getIdToken();
        const response = await fetch(apiUrl(`/resources/${id}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error('Failed to delete resource');
        setResources((prev) => prev.filter((res) => res.id !== id));
      } catch (err) {
        console.error('Error deleting document:', err);
        setError(err.message || 'Failed to delete resource.');
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[calc(100vh-140px)]">
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Faculty Dashboard</h1>
        <p className="text-slate-300">Manage your uploaded course materials and monitor student ratings.</p>
      </div>

      <div className="glass p-6 sm:p-8 rounded-2xl relative">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <h2 className="text-2xl font-bold text-white">My Uploads</h2>
          <span className="bg-blue-500/20 text-blue-300 px-4 py-1.5 rounded-full text-sm font-medium border border-blue-500/40">
            {resources.length} Resources Active
          </span>
        </div>

        <div className="mb-6">
          <ErrorBanner message={error} onRetry={fetchMyResources} />
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your uploads…" />
        ) : resources.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {resources.map((resource) => (
              <div key={resource.id} className="relative">
                <ResourceCard resource={resource} />
                <button
                  type="button"
                  onClick={() => handleDelete(resource.id)}
                  aria-label={`Delete ${resource.title}`}
                  title="Delete Resource"
                  className="absolute top-3 right-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-red-600 hover:bg-red-500 text-white rounded-lg shadow-lg transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="📤"
            title="No uploads yet"
            description="You haven't uploaded any study materials yet."
            action={
              <Link
                to="/upload"
                className="min-h-[48px] inline-flex items-center bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-xl transition-colors"
              >
                Upload Your First Resource
              </Link>
            }
          />
        )}
      </div>
    </div>
  );
};

export default FacultyDashboard;
