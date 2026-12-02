import { useAuth } from '../context/AuthContext';
import { apiUrl } from '../services/api';
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaRobot, FaTimes, FaPaperPlane, FaSpinner } from 'react-icons/fa';

const AiChatWidget = () => {
  const { currentUser } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hi there! I am your AI Study Assistant. How can I help you today?' },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!currentUser?.emailVerified || !inputMessage.trim() || isLoading) return;

    const userMessage = { role: 'user', content: inputMessage.trim() };
    const newMessages = [...messages, userMessage];

    setMessages(newMessages);
    setInputMessage('');
    setIsLoading(true);

    try {
      const token = await currentUser.getIdToken();
      const apiMessages = [];
      let characters = 0;
      for (const message of [...newMessages].reverse()) {
        if (apiMessages.length >= 20 || characters + message.content.length > 16000) break;
        if (message.content.length > 4000) break;
        apiMessages.unshift({ role: message.role, content: message.content });
        characters += message.content.length;
      }

      const response = await fetch(apiUrl('/ai/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messages: apiMessages }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to fetch response');

      setMessages((prev) => [...prev, data]);
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: error.message || 'Sorry, I am having trouble connecting right now. Please try again later.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <motion.button
          type="button"
          aria-label="Open AI Study Assistant"
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 min-w-[52px] min-h-[52px] p-4 rounded-full bg-purple-600 text-white shadow-lg hover:bg-purple-700 transition-colors z-50 flex items-center justify-center"
          onClick={() => setIsOpen(true)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <FaRobot size={24} aria-hidden="true" />
        </motion.button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.section
            aria-label="AI Study Assistant"
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-6 sm:right-6 sm:w-96 h-[460px] max-h-[80vh] bg-slate-900 rounded-2xl shadow-2xl flex flex-col z-50 overflow-hidden border border-white/15"
          >
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 flex justify-between items-center text-white">
              <div className="flex items-center space-x-2">
                <FaRobot size={20} aria-hidden="true" />
                <span className="font-semibold text-base sm:text-lg">AI Study Assistant</span>
              </div>
              <button
                type="button"
                aria-label="Close AI Study Assistant"
                onClick={() => setIsOpen(false)}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-white hover:text-slate-200 rounded-lg transition-colors"
              >
                <FaTimes size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 p-4 overflow-y-auto bg-slate-950/70 flex flex-col space-y-3" aria-live="polite">
              {messages.map((msg, index) => (
                <div
                  key={index}
                  className={`max-w-[85%] p-3 rounded-xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-purple-600 text-white self-end rounded-br-none'
                      : 'bg-slate-800 text-slate-100 self-start rounded-bl-none'
                  }`}
                >
                  <p>{msg.content}</p>
                </div>
              ))}
              {isLoading && (
                <div className="bg-slate-800 text-slate-100 self-start p-3 rounded-xl rounded-bl-none" role="status" aria-label="Thinking">
                  <FaSpinner className="animate-spin" aria-hidden="true" />
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="p-3 bg-slate-900 border-t border-white/10 flex items-center gap-2">
              <label htmlFor="ai-chat-input" className="sr-only">
                Ask a study question
              </label>
              <input
                id="ai-chat-input"
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder={!currentUser ? 'Sign in to use the assistant' : 'Ask a study question...'}
                maxLength={4000}
                className="flex-1 min-h-[44px] bg-slate-800 text-slate-100 placeholder-slate-400 rounded-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                disabled={isLoading || !currentUser?.emailVerified}
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={isLoading || !currentUser?.emailVerified || !inputMessage.trim()}
                className="min-w-[44px] min-h-[44px] rounded-full bg-purple-600 text-white hover:bg-purple-700 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors"
              >
                <FaPaperPlane size={14} aria-hidden="true" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
};

export default AiChatWidget;
