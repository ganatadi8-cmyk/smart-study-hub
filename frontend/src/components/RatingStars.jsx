import React from 'react';
import { FaStar, FaRegStar } from 'react-icons/fa';

const RatingStars = ({ rating = 0, onRate, readonly = false, size = 'md' }) => {
  const iconSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const rounded = Math.round((Number(rating) || 0) * 10) / 10;

  if (readonly) {
    return (
      <div
        className="flex items-center gap-1"
        role="img"
        aria-label={`Rated ${rounded} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className="inline-flex items-center">
            {star <= rating ? (
              <FaStar className={`${iconSize} text-yellow-400`} aria-hidden="true" />
            ) : (
              <FaRegStar className={`${iconSize} text-slate-400`} aria-hidden="true" />
            )}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1" role="group" aria-label="Rate this resource">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onRate && onRate(star)}
          aria-label={`Rate ${star} out of 5 stars`}
          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg cursor-pointer hover:scale-110 hover:bg-white/5 transition-transform"
        >
          {star <= rating ? (
            <FaStar className={`${iconSize} text-yellow-400`} aria-hidden="true" />
          ) : (
            <FaRegStar className={`${iconSize} text-slate-300 hover:text-yellow-400`} aria-hidden="true" />
          )}
        </button>
      ))}
    </div>
  );
};

export default RatingStars;
