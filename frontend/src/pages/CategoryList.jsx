import React from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import CategoryCard from '../components/CategoryCard';

const Categories = () => {
  const { branchId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const branchName = location.state?.branchName || branchId.toUpperCase();
  const branchShortName = location.state?.branchShortName || branchId.toUpperCase();

  const categories = [
    {
      id: 'Notes',
      name: 'Notes',
      description: 'Comprehensive handwritten and digital notes',
      icon: '📝',
      gradient: 'from-blue-500 to-cyan-500',
    },
    {
      id: 'PPT',
      name: 'PPTs',
      description: 'Presentation slides for quick revision',
      icon: '📊',
      gradient: 'from-purple-500 to-pink-500',
    },
    {
      id: 'Previous Paper',
      name: 'Previous Papers',
      description: 'Past examination question papers',
      icon: '📄',
      gradient: 'from-orange-500 to-red-500',
    },
    {
      id: 'Video',
      name: 'Video Lectures',
      description: 'Curated video tutorials and lectures',
      icon: '▶️',
      gradient: 'from-green-500 to-emerald-500',
    },
  ];

  const handleCategorySelect = (category) => {
    navigate(`/resources/${branchId}/${category.id}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="mb-4">
        <button
          type="button"
          onClick={() => navigate('/branches')}
          className="min-h-[44px] px-2 inline-flex items-center text-slate-300 hover:text-white transition-colors"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Branches
        </button>
      </div>

      <div className="text-center mb-12">
        <div className="inline-block px-4 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 text-sm font-semibold mb-4">
          {branchShortName} Department
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold text-white mb-4">
          Select Resource Type
        </h1>
        <p className="text-base sm:text-xl text-slate-300 max-w-2xl mx-auto">
          Access study materials for <span className="text-blue-400 font-semibold">{branchName}</span> classified by category.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {categories.map((category) => (
          <CategoryCard key={category.id} category={category} onClick={handleCategorySelect} />
        ))}
      </div>
    </div>
  );
};

export default Categories;
