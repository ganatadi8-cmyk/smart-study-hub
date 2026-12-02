import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import BranchCard from '../components/BranchCard';
import { fetchBranches } from '../services/api';
import { ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const Branches = () => {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const loadBranches = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchBranches();
      setBranches(data);
    } catch (err) {
      console.error('Error fetching branches:', err);
      setError('Failed to load branches. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, []);

  const handleBranchSelect = (branch) => {
    navigate(`/categories/${branch.id}`, {
      state: { branchName: branch.name, branchShortName: branch.shortName },
    });
  };

  if (loading) {
    return <LoadingSpinner label="Loading engineering branches…" />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="text-center mb-12">
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white mb-4">
          Select Your Branch
        </h1>
        <p className="text-base sm:text-xl text-slate-300 max-w-2xl mx-auto">
          Choose your engineering department to discover tailored study materials, previous papers, and video lectures.
        </p>
      </div>

      {error ? (
        <div className="max-w-2xl mx-auto">
          <ErrorBanner message={error} onRetry={loadBranches} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {branches.map((branch) => (
            <BranchCard key={branch.id} branch={branch} onClick={handleBranchSelect} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Branches;
