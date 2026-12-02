import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';

export function renderHomeHtml() {
  return renderToString(
    <MotionConfig reducedMotion="always">
      <ThemeProvider>
        <AuthProvider>
          <StaticRouter location="/">
            <div className="min-h-screen flex flex-col font-sans selection:bg-purple-500/30">
              <Navbar />
              <main id="main-content" className="flex-grow">
                <Home />
              </main>
              <Footer />
            </div>
          </StaticRouter>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
