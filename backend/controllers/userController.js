const { query } = require('../config/db');
const { formatUser } = require('./authController');

const VALID_ROLES = new Set(['Student', 'Faculty', 'Admin']);

const getAllUsers = async (req, res) => {
  try {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Only Admins can view the users list.' });
    }

    const result = await query(
      `SELECT id, name, email, role, email_verified, test_score, resources_uploaded, created_at
       FROM users
       ORDER BY created_at DESC`
    );
    res.status(200).json(result.rows.map(formatUser));
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
};

const updateUserRole = async (req, res) => {
  try {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Only Admins can change user roles.' });
    }

    const { id } = req.params;
    const { role } = req.body || {};
    if (!VALID_ROLES.has(role)) {
      return res.status(400).json({ error: 'Role must be Student, Faculty, or Admin.' });
    }
    if (id === req.user.uid) {
      return res.status(400).json({ error: 'You cannot change your own administrator role.' });
    }

    const updated = await query(
      `UPDATE users
       SET role = $1, token_version = token_version + 1
       WHERE id = $2
       RETURNING id, name, email, role, email_verified, test_score, resources_uploaded, created_at`,
      [role, id]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User role updated.', user: formatUser(updated.rows[0]) });
  } catch (error) {
    console.error('Error updating role:', error);
    res.status(500).json({ error: 'Failed to update user role' });
  }
};

const deleteUser = async (req, res) => {
  try {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Only Admins can delete users.' });
    }

    const { id } = req.params;
    if (id === req.user.uid) {
      return res.status(400).json({ error: 'You cannot delete your own administrator account.' });
    }

    const result = await query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
};

const getLeaderboard = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, name, test_score, resources_uploaded
       FROM users
       WHERE role = 'Student'`
    );

    const students = result.rows.map((row) => {
      const testScore = Number(row.test_score) || 0;
      const resourcesUploaded = Number(row.resources_uploaded) || 0;
      return {
        id: row.id,
        name: row.name || 'Anonymous Student',
        testScore,
        resourcesUploaded,
        totalScore: testScore + resourcesUploaded * 50,
      };
    });

    students.sort((a, b) => b.totalScore - a.totalScore);
    res.status(200).json(students);
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
};

const getUserProfile = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, name, email, role, email_verified, test_score, resources_uploaded, created_at
       FROM users WHERE id = $1`,
      [req.user.uid]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    res.json(formatUser(result.rows[0]));
  } catch (error) {
    console.error('Profile lookup failed:', error);
    res.status(503).json({ error: 'Unable to load your profile. Please try again.' });
  }
};

const getBookmarks = async (req, res) => {
  try {
    const apiBase = (process.env.PUBLIC_API_URL || '/api').replace(/\/$/, '');
    const result = await query(
      `SELECT r.id, r.title, r.branch, r.subject, r.type, r.description, r.video_url, r.file_name, r.mime_type, r.file_size, r.chunk_count, r.uploaded_by, r.rating, r.rating_count, r.created_at
       FROM bookmarks b
       JOIN resources r ON r.id = b.resource_id
       WHERE b.user_id = $1 AND r.status = 'ready'
       ORDER BY b.created_at DESC`,
      [req.user.uid]
    );
    const items = result.rows.map((row) => ({
      id: row.id,
      title: row.title,
      branch: row.branch,
      subject: row.subject,
      type: row.type,
      description: row.description || '',
      videoURL: row.video_url || undefined,
      fileName: row.file_name || undefined,
      mimeType: row.mime_type || undefined,
      fileSize: Number(row.file_size) || 0,
      chunkCount: Number(row.chunk_count) || 0,
      fileURL: row.file_name ? `${apiBase}/resources/${row.id}/file` : undefined,
      uploadedBy: row.uploaded_by,
      rating: Number(row.rating) || 0,
      ratingCount: Number(row.rating_count) || 0,
      createdAt: row.created_at,
    }));
    res.json(items);
  } catch (error) {
    console.error('Error fetching bookmarks:', error);
    res.status(503).json({ error: 'Unable to load saved resources.' });
  }
};

const addBookmark = async (req, res) => {
  try {
    const { resourceId } = req.params;
    const exists = await query("SELECT id FROM resources WHERE id = $1 AND status = 'ready'", [resourceId]);
    if (exists.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found.' });
    }
    await query(
      `INSERT INTO bookmarks (user_id, resource_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, resource_id) DO NOTHING`,
      [req.user.uid, resourceId]
    );
    res.status(201).json({ bookmarked: true });
  } catch (error) {
    console.error('Error adding bookmark:', error);
    res.status(503).json({ error: 'Unable to save bookmark.' });
  }
};

const removeBookmark = async (req, res) => {
  try {
    await query('DELETE FROM bookmarks WHERE user_id = $1 AND resource_id = $2', [
      req.user.uid,
      req.params.resourceId,
    ]);
    res.json({ bookmarked: false });
  } catch (error) {
    console.error('Error removing bookmark:', error);
    res.status(503).json({ error: 'Unable to remove bookmark.' });
  }
};

module.exports = {
  getAllUsers,
  updateUserRole,
  deleteUser,
  getLeaderboard,
  getUserProfile,
  getBookmarks,
  addBookmark,
  removeBookmark,
};
