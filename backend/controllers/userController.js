const { query } = require('../config/db');
const { formatUser } = require('./authController');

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

module.exports = {
  getAllUsers,
  deleteUser,
  getLeaderboard,
  getUserProfile,
};
