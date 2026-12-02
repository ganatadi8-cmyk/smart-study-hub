import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { FiBookOpen, FiShare2, FiStar, FiAward } from 'react-icons/fi';

const Home = () => {
  const features = [
    {
      icon: <FiBookOpen aria-hidden="true" />,
      title: 'Organized Library',
      desc: 'Access branch-wise lecture notes, PPT presentations, past exam papers, and video lectures.',
    },
    {
      icon: <FiShare2 aria-hidden="true" />,
      title: 'Faculty & Peer Sharing',
      desc: 'Upload verified study materials and collaborate with classmates in topic discussions.',
    },
    {
      icon: <FiStar aria-hidden="true" />,
      title: 'Rated Materials',
      desc: 'Find top-rated study guides and exam prep curated by students across your department.',
    },
    {
      icon: <FiAward aria-hidden="true" />,
      title: 'Mock Tests & Ranks',
      desc: 'Practice with branch mock tests, get instant scoring, and track progress on the leaderboard.',
    },
  ];

  const branches = [
    { id: 'cse', label: 'CSE' },
    { id: 'it', label: 'IT' },
    { id: 'ece', label: 'ECE' },
    { id: 'eee', label: 'EEE' },
    { id: 'mech', label: 'MECH' },
    { id: 'civil', label: 'CIVIL' },
    { id: 'ai', label: 'AI & DS' },
    { id: 'aero', label: 'AERO' },
    { id: 'chem', label: 'CHEM' },
  ];

  return (
    <div className="min-h-[calc(100vh-140px)]">
      <section className="pt-12 sm:pt-16 pb-16 sm:pb-24 px-4 sm:px-6 relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center relative z-10 flex flex-col items-center">
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden mb-6 border-2 border-purple-400/40 shadow-[0_0_32px_rgba(139,92,246,0.35)]">
            <img
              src="/logo.webp"
              alt="Smart Study Hub emblem"
              width="144"
              height="144"
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
          </div>

          <p className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-blue-400 mb-3">
            Built for Engineering Students
          </p>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold mb-5 text-white leading-tight">
            Notes, Mock Tests &amp; Study Resources in One Hub
          </h1>

          <p className="text-base sm:text-xl text-slate-300 mb-8 max-w-2xl mx-auto leading-relaxed">
            Smart Study Hub helps engineering students find branch-wise notes, presentations, previous exam papers, and practice tests without searching across scattered drives.
          </p>

          <div className="flex flex-col items-center gap-3">
            <Link
              to="/library"
              className="min-h-[48px] px-8 py-3.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white rounded-xl font-bold text-base sm:text-lg transition-transform hover:scale-[1.02] shadow-[0_0_20px_rgba(59,130,246,0.4)] inline-flex items-center justify-center"
            >
              Browse Study Library
            </Link>
            <Link
              to="/branches"
              className="min-h-[44px] px-4 inline-flex items-center text-sm font-semibold text-blue-400 hover:text-blue-300 underline underline-offset-4"
            >
              Or explore by engineering branch →
            </Link>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16 px-4 sm:px-6 bg-black/20">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-center text-white mb-10 sm:mb-12">
            Everything You Need to Prepare Faster
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, i) => (
              <motion.article
                key={feature.title}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2, delay: i * 0.03 }}
                className="glass p-6 sm:p-7 rounded-2xl flex flex-col items-center text-center"
              >
                <div className="text-3xl text-blue-400 mb-4 p-3.5 bg-blue-500/10 rounded-full">
                  {feature.icon}
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white mb-2">{feature.title}</h3>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{feature.desc}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="py-12 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-xl sm:text-2xl font-bold text-white mb-3">Supported Engineering Branches</h2>
          <p className="text-sm sm:text-base text-slate-300 mb-6">
            Jump directly into notes, PPTs, past papers, and lectures for your department.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {branches.map((b) => (
              <Link
                key={b.id}
                to={`/categories/${b.id}`}
                className="min-h-[44px] px-4 py-2 glass rounded-xl text-sm font-semibold text-blue-300 hover:text-white inline-flex items-center justify-center"
              >
                {b.label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
