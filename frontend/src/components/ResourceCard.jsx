import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import RatingStars from './RatingStars';
import { FiFileText, FiVideo, FiFile } from 'react-icons/fi';

const ResourceCard = ({ resource }) => {
  const getIcon = (type) => {
    switch (type) {
      case 'Notes':
      case 'Previous Paper':
        return <FiFileText className="text-blue-400 text-xl" aria-hidden="true" />;
      case 'Video':
        return <FiVideo className="text-purple-400 text-xl" aria-hidden="true" />;
      case 'PPT':
        return <FiFile className="text-orange-400 text-xl" aria-hidden="true" />;
      default:
        return <FiFileText className="text-slate-300 text-xl" aria-hidden="true" />;
    }
  };

  return (
    <motion.article
      whileHover={{ y: -4 }}
      className="glass p-5 rounded-xl flex flex-col items-start gap-3 transition-all h-full"
    >
      <div className="flex justify-between w-full items-start gap-2">
        <span className="px-3 py-1 bg-white/5 rounded-full text-xs font-semibold tracking-wide text-blue-300 border border-white/10">
          {resource.subject}
        </span>
        <div className="p-2 bg-white/5 rounded-lg border border-white/10 shrink-0" title={resource.type}>
          {getIcon(resource.type)}
        </div>
      </div>

      <h3 className="text-xl font-bold mt-1 text-white line-clamp-2">
        {resource.title}
      </h3>

      <p className="text-sm text-slate-300 line-clamp-3 mb-2 flex-grow">
        {resource.description || 'No description provided.'}
      </p>

      <div className="w-full flex justify-between items-center mt-auto pt-3 border-t border-white/10 gap-2">
        <RatingStars rating={resource.rating} readonly size="sm" />
        <Link
          to={`/resource/${resource.id}`}
          className="text-sm font-semibold text-blue-400 hover:text-blue-300 min-h-[44px] inline-flex items-center px-2"
        >
          View Details →
        </Link>
      </div>
    </motion.article>
  );
};

export default ResourceCard;
