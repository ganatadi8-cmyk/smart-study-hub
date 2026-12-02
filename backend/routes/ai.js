const router = require('express').Router();
const { OpenAI } = require('openai');
const { verifyToken, requireVerifiedEmail } = require('../middleware/authMiddleware');
const { aiRateLimit } = require('../middleware/aiRateLimit');

const SYSTEM_PROMPT = 'You are the Smart Study Hub study assistant. Explain concepts clearly and concisely. Admit uncertainty. You cannot access the site study materials; do not claim to have read them.';
const DEFAULT_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.0-flash'];

const toGeminiContents = (messages) => {
  // Gemini expects the conversation history to start with a user turn.
  const firstUserIndex = messages.findIndex((m) => m.role === 'user');
  const trimmed = firstUserIndex === -1 ? messages : messages.slice(firstUserIndex);
  const contents = [];
  for (const message of trimmed) {
    const role = message.role === 'assistant' ? 'model' : 'user';
    const last = contents.at(-1);
    if (last && last.role === role) {
      last.parts.push({ text: message.content });
    } else {
      contents.push({ role, parts: [{ text: message.content }] });
    }
  }
  return contents;
};

const callGemini = async (apiKey, messages) => {
  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const models = configuredModel ? [configuredModel] : DEFAULT_GEMINI_MODELS;
  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: toGeminiContents(messages),
    generationConfig: { maxOutputTokens: 800 },
  };

  let lastError;
  for (const model of models) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (response.ok) {
      const data = await response.json();
      const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((part) => part?.text || '')
        .join('')
        .trim();
      if (text) return text;
      throw Object.assign(new Error('Empty Gemini response'), { status: 502 });
    }

    lastError = Object.assign(new Error(`Gemini API failed (${response.status})`), { status: response.status });
    if (response.status === 404 && !configuredModel) continue;
    throw lastError;
  }

  throw lastError || Object.assign(new Error('Gemini API unavailable'), { status: 502 });
};

const validateChat = (req, res, next) => {
  const messages = req.body?.messages;
  if (!Array.isArray(messages) || !messages.length || messages.length > 20 ||
    messages.some(m => !m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || !m.content.trim() || m.content.length > 4000) ||
    messages.reduce((n, m) => n + m.content.length, 0) > 16000 || messages.at(-1).role !== 'user') {
    return res.status(400).json({ error: 'Send up to 20 user/assistant messages, up to 4,000 characters each and 16,000 total, ending with a question.' });
  }
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !openaiKey) return res.status(503).json({ error: 'The AI assistant is not configured yet.' });
  next();
};

router.post('/chat', verifyToken, requireVerifiedEmail, validateChat, aiRateLimit, async (req, res) => {
  try {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const openaiKey = process.env.OPENAI_API_KEY?.trim();

    if (geminiKey) {
      const content = await callGemini(geminiKey, req.body.messages);
      return res.json({ role: 'assistant', content });
    }

    const client = new OpenAI({ apiKey: openaiKey, timeout: 30000, maxRetries: 0 });
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      max_completion_tokens: 800,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...req.body.messages.map(({ role, content }) => ({ role, content }))
      ]
    });
    res.json({ role: 'assistant', content: completion.choices[0].message.content });
  } catch (error) {
    res.status(error.status === 429 ? 429 : 502).json({ error: error.status === 429 ? 'The AI service is temporarily at its usage limit.' : 'The AI service could not respond. Please try again.' });
  }
});

module.exports = router;
