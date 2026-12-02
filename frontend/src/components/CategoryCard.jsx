import React from 'react';
import { motion } from 'framer-motion';

const CategoryCard = ({ category, onClick }) => {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -4, scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      onClick={() => onClick(category)}
      className="w-full h-full glass p-8 rounded-2xl cursor-pointer relative overflow-hidden group hover:shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all duration-300 flex flex-col items-center justify-center text-center"
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${category.gradient} opacity-10 group-hover:opacity-20 transition-opacity`} />

      <div className="text-5xl mb-4 transform group-hover:scale-110 transition-transform" aria-hidden="true">
        {category.icon}
      </div>

      <h2 className="text-2xl font-bold text-white mb-2">{category.name}</h2>
      <p className="text-slate-300 text-sm">{category.description}</p>
    </motion.button>
  );
};

export default CategoryCard;
