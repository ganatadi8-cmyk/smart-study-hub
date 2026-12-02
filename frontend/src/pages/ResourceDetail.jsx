import { apiUrl } from '../services/api';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import RatingStars from '../components/RatingStars';
import { useAuth } from '../context/AuthContext';
import { FiDownload, FiArrowLeft, FiClock, FiUser } from 'react-icons/fi';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const ResourceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [resource, setResource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [userRating, setUserRating] = useState(0);
  const [actionError, setActionError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);

  useEffect(() => {
    const fetchResource = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const response = await fetch(apiUrl(`/resources/${id}`));
        if (response.status === 404) {
          setResource(null);
          return;
        }
        if (!response.ok) throw new Error('Failed to load resource.');
        const resData = await response.json();
        setResource(resData);
      } catch (error) {
        console.error('Error fetching document:', error);
        setLoadError('Unable to load this resource. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchResource();
  }, [id]);

  const handleRate = async (newRating) => {
    if (!currentUser) {
      setActionError('Please sign in to rate resources.');
      return;
    }

    setActionError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl(`/resources/${id}/rate`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rating: newRating }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to rate resource');

      setResource((prev) => ({
        ...prev,
        rating: data.rating,
        ratingCount: data.count,
      }));
      setUserRating(newRating);
    } catch (error) {
      console.error('Error updating rating', error);
      setActionError(error.message || 'Unable to submit rating.');
    }
  };

  const handleChunkedDownload = async () => {
    if (!resource || downloading) return;
    setDownloading(true);
    setDownloadProgress(0);
    setActionError('');

    try {
      const count = Number(resource.chunkCount) || 0;
      const parts = [];
      for (let index = 0; index < count; index += 1) {
        const response = await fetch(apiUrl(`/resources/${resource.id}/chunk/${index}`));
        if (!response.ok) throw new Error('Unable to download file chunk.');
        parts.push(await response.arrayBuffer());
        setDownloadProgress(Math.round(((index + 1) / count) * 100));
      }

      const blob = new Blob(parts, { type: resource.mimeType || 'application/octet-stream' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = resource.fileName || 'study-material.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (error) {
      console.error('Chunked download failed:', error);
      setActionError(error.message || 'Unable to download this file.');
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this resource?')) {
      setActionError('');
      try {
        const token = await currentUser.getIdToken();
        const response = await fetch(apiUrl(`/resources/${id}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          navigate(-1);
        } else {
          const data = await response.json().catch(() => ({}));
          setActionError(data.error || 'Failed to delete resource.');
        }
      } catch (error) {
        console.error('Error deleting resource:', error);
        setActionError('Failed to delete resource.');
      }
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading resource details…" />;
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <ErrorBanner message={loadError} onRetry={() => window.location.reload()} />
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <EmptyState
          title="Resource not found"
          description="This study material may have been removed."
          action={
            <button
              type="button"
              onClick={() => navigate('/library')}
              className="min-h-[44px] px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold"
            >
              Back to Library
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[calc(100vh-140px)]">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="min-h-[44px] px-2 inline-flex items-center gap-2 text-slate-300 hover:text-white transition-colors mb-6"
      >
        <FiArrowLeft aria-hidden="true" /> Back
      </button>

      <div className="glass p-6 sm:p-10 rounded-3xl relative overflow-hidden">
        <div className="space-y-6 relative z-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-4 py-1.5 bg-blue-500/20 text-blue-300 rounded-full text-sm font-semibold border border-blue-500/30">
              {resource.subject}
            </span>
            <span className="px-4 py-1.5 bg-purple-500/20 text-purple-300 rounded-full text-sm font-semibold border border-purple-500/30">
              {resource.type}
            </span>
            {resource.fileSize > 0 && (
              <span className="px-3 py-1 bg-white/5 text-slate-300 rounded-full text-xs font-medium border border-white/10">
                {formatBytes(resource.fileSize)}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight">
            {resource.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-sm text-slate-300">
            <div className="flex items-center gap-2">
              <FiUser aria-hidden="true" /> Contributor
            </div>
            <div className="flex items-center gap-2">
              <FiClock aria-hidden="true" /> {resource.createdAt ? new Date(resource.createdAt).toLocaleDateString() : 'Recently'}
            </div>
            <div className="flex items-center gap-2">
              <RatingStars rating={resource.rating} readonly size="sm" />
              <span className="text-slate-300">
                ({(resource.rating || 0).toFixed(1)}) • {resource.ratingCount || 0} reviews
              </span>
            </div>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-white mb-2">Description</h2>
            <p className="text-slate-200 leading-relaxed whitespace-pre-line">
              {resource.description || 'No description provided.'}
            </p>
          </div>

          <ErrorBanner message={actionError} />

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-6 border-t border-white/10">
            <div className="space-y-2 text-center sm:text-left">
              <p className="text-sm font-medium text-slate-200">Rate this resource:</p>
              <RatingStars rating={userRating} onRate={handleRate} size="lg" />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              {(currentUser?.role === 'Admin' || currentUser?.uid === resource?.uploadedBy) && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="min-h-[48px] flex justify-center items-center px-6 py-3 bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/35 rounded-xl font-bold transition-colors"
                >
                  Delete Resource
                </button>
              )}

              {resource.type === 'Video' && resource.videoURL ? (
                <a
                  href={resource.videoURL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] flex items-center justify-center gap-2 px-7 py-3.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white rounded-xl font-bold text-base sm:text-lg transition-transform hover:scale-[1.02] shadow-[0_0_20px_rgba(59,130,246,0.4)]"
                >
                  <FiDownload aria-hidden="true" />
                  Watch Video
                </a>
              ) : resource.chunkCount > 0 ? (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={handleChunkedDownload}
                  className="min-h-[48px] flex items-center justify-center gap-2 px-7 py-3.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white rounded-xl font-bold text-base sm:text-lg transition-transform hover:scale-[1.02] shadow-[0_0_20px_rgba(59,130,246,0.4)] disabled:opacity-60"
                >
                  <FiDownload aria-hidden="true" />
                  {downloading ? `Downloading… ${downloadProgress}%` : 'Download Resource'}
                </button>
              ) : resource.fileURL ? (
                <a
                  href={resource.fileURL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] flex items-center justify-center gap-2 px-7 py-3.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white rounded-xl font-bold text-base sm:text-lg transition-transform hover:scale-[1.02] shadow-[0_0_20px_rgba(59,130,246,0.4)]"
                >
                  <FiDownload aria-hidden="true" />
                  Download Resource
                </a>
              ) : (
                <span className="min-h-[48px] flex items-center justify-center px-6 py-3 bg-white/5 text-slate-300 border border-white/15 rounded-xl text-sm">
                  Resource file unavailable
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResourceDetail;
