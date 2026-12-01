const { db } = require('../config/firebase-admin');

// Fetch all discussions
const getDiscussions = async (req, res) => {
  try {
    const snapshot = await db.collection('discussions').get();
    const discussions = [];

    snapshot.forEach((doc) => {
      discussions.push({
        id: doc.id,
        ...doc.data()
      });
    });

    // Sort by chronological order (newest first)
    discussions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.status(200).json(discussions);
  } catch (error) {
    console.error("Error fetching discussions:", error);
    res.status(500).json({ error: "Failed to load discussions" });
  }
};

// Post a new question thread
const postDiscussion = async (req, res) => {
  try {
    const { question } = req.body || {};
    
    if (typeof question !== 'string' || !question.trim() || question.trim().length > 4000) {
      return res.status(400).json({ error: "Question must be a non-empty string up to 4,000 characters." });
    }

    // Require authentication
    if (!req.user || !req.user.uid) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const userSnap = await db.collection('users').doc(req.user.uid).get();
    const userData = userSnap.exists ? userSnap.data() : { name: req.user.name || "Anonymous", role: req.user.role || "Student" };

    const newDiscussion = {
      user: userData.name || "Anonymous",
      role: userData.role || "Student",
      question: question.trim(),
      timestamp: new Date().toISOString(),
      replies: []
    };

    const docRef = db.collection('discussions').doc();
    await docRef.set(newDiscussion);
    
    res.status(201).json({ 
      message: 'Discussion posted', 
      discussion: { id: docRef.id, ...newDiscussion } 
    });
  } catch (error) {
    console.error("Error posting discussion:", error);
    res.status(500).json({ error: "Failed to post discussion" });
  }
};

// Reply to an existing thread
const replyToDiscussion = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body || {};

    if (typeof message !== 'string' || !message.trim() || message.trim().length > 4000) {
      return res.status(400).json({ error: "Reply message must be a non-empty string up to 4,000 characters." });
    }

    if (!req.user || !req.user.uid) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const docRef = db.collection('discussions').doc(id);
    const userSnap = await db.collection('users').doc(req.user.uid).get();
    const userData = userSnap.exists ? userSnap.data() : { name: req.user.name || "Anonymous", role: req.user.role || "Student" };

    const newReply = {
      id: `reply_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      user: userData.name || "Anonymous",
      role: userData.role || "Student",
      message: message.trim(),
      timestamp: new Date().toISOString()
    };

    const saved = await db.runTransaction(async (tx) => {
      const docSnap = await tx.get(docRef);
      if (!docSnap.exists) return false;
      const discussionData = docSnap.data();
      const replies = Array.isArray(discussionData.replies) ? [...discussionData.replies, newReply] : [newReply];
      tx.set(docRef, { replies }, { merge: true });
      return true;
    });

    if (!saved) {
      return res.status(404).json({ error: "Discussion thread not found" });
    }

    res.status(201).json({ message: "Reply posted successfully", reply: newReply });
  } catch (error) {
    console.error("Error replying to discussion:", error);
    res.status(500).json({ error: "Failed to post reply" });
  }
};

module.exports = {
  getDiscussions,
  postDiscussion,
  replyToDiscussion
};
