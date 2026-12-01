const crypto = require('node:crypto');
const { MAX_FILE_MB } = require('../middleware/uploads');
const { query, withTransaction } = require('../config/db');

function formatResource(row) {
  const apiBase = (process.env.PUBLIC_API_URL || '/api').replace(/\/$/, '');
  return {
    id: row.id,
    title: row.title,
    branch: row.branch,
    subject: row.subject,
    type: row.type,
    description: row.description || '',
    videoURL: row.video_url || undefined,
    fileName: row.file_name || undefined,
    mimeType: row.mime_type || undefined,
    fileURL: row.file_name ? `${apiBase}/resources/${row.id}/file` : undefined,
    uploadedBy: row.uploaded_by,
    rating: Number(row.rating) || 0,
    ratingCount: Number(row.rating_count) || 0,
    createdAt: row.created_at,
  };
}

const getBranches = async (req, res) => {
  try {
    const branches = [
      { id: 'cse', name: 'Computer Science Engineering', shortName: 'CSE', icon: '💻' },
      { id: 'it', name: 'Information Technology', shortName: 'IT', icon: '🌐' },
      { id: 'ece', name: 'Electronics and Communication', shortName: 'ECE', icon: '📡' },
      { id: 'eee', name: 'Electrical Engineering', shortName: 'EEE', icon: '⚡' },
      { id: 'mech', name: 'Mechanical Engineering', shortName: 'MECH', icon: '⚙️' },
      { id: 'civil', name: 'Civil Engineering', shortName: 'CIVIL', icon: '🏗️' },
      { id: 'ai', name: 'Artificial Intelligence & Data Science', shortName: 'AI&DS', icon: '🤖' },
      { id: 'aero', name: 'Aerospace Engineering', shortName: 'AERO', icon: '🚀' },
      { id: 'chem', name: 'Chemical Engineering', shortName: 'CHEM', icon: '🧪' },
    ];
    res.json(branches);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getAllResources = async (req, res) => {
  try {
    const { branch, type } = req.query;
    const conditions = [];
    const params = [];

    if (branch) {
      params.push(branch);
      conditions.push(`branch = $${params.length}`);
    }
    if (type) {
      params.push(type);
      conditions.push(`type = $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT id, title, branch, subject, type, description, video_url, file_name, mime_type, uploaded_by, rating, rating_count, created_at
       FROM resources
       ${whereClause}
       ORDER BY created_at DESC`,
      params
    );

    res.status(200).json(result.rows.map(formatResource));
  } catch {
    res.status(500).json({ message: 'Failed to load resources' });
  }
};

const getResourceById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT id, title, branch, subject, type, description, video_url, file_name, mime_type, uploaded_by, rating, rating_count, created_at
       FROM resources
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    res.json(formatResource(result.rows[0]));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteResource = async (req, res) => {
  try {
    const { id } = req.params;
    const outcome = await withTransaction(async (client) => {
      const existing = await client.query(
        'SELECT id, uploaded_by FROM resources WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (existing.rows.length === 0) return { status: 404, error: 'Resource not found' };

      const row = existing.rows[0];
      const isOwner = row.uploaded_by === req.user.uid;
      const isAdmin = req.user.role === 'Admin';
      if (!isOwner && !isAdmin) {
        return { status: 403, error: 'Not authorized to delete this resource' };
      }

      await client.query('DELETE FROM resources WHERE id = $1', [id]);
      if (row.uploaded_by) {
        await client.query(
          'UPDATE users SET resources_uploaded = GREATEST(0, resources_uploaded - 1) WHERE id = $1',
          [row.uploaded_by]
        );
      }
      return { status: 200 };
    });

    if (outcome.status !== 200) {
      return res.status(outcome.status).json({ error: outcome.error });
    }

    res.json({ message: 'Resource deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const rateResource = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating } = req.body || {};

    if (typeof rating !== 'number' || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Invalid rating value' });
    }

    const updated = await withTransaction(async (client) => {
      const existing = await client.query(
        'SELECT rating, rating_count FROM resources WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (existing.rows.length === 0) return null;

      const row = existing.rows[0];
      const prevCount = Number(row.rating_count) || 0;
      const prevRating = Number(row.rating) || 0;
      const newCount = prevCount + 1;
      const newAvg = (prevRating * prevCount + rating) / newCount;

      await client.query(
        'UPDATE resources SET rating = $1, rating_count = $2 WHERE id = $3',
        [newAvg, newCount, id]
      );
      return { rating: newAvg, count: newCount };
    });

    if (!updated) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    res.json({ message: 'Rating updated', ...updated });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const uploadResource = async (req, res) => {
  const { title, branch, subject, type, description = '', videoURL } = req.body || {};
  const validBranches = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI', 'AERO', 'CHEM'];
  const validTypes = ['Notes', 'PPT', 'Video', 'Previous Paper'];

  if (
    ![title, subject].every((v) => typeof v === 'string' && v.trim() && v.length <= 200) ||
    !validBranches.includes(branch) ||
    !validTypes.includes(type) ||
    typeof description !== 'string' ||
    description.length > 5000
  ) {
    return res.status(400).json({
      error:
        'Provide a title, subject, valid branch and resource type. Description must be at most 5,000 characters.',
    });
  }

  let video;
  let detected;
  if (type === 'Video') {
    try {
      video = new URL(videoURL);
    } catch {
      return res.status(400).json({ error: 'Provide a valid HTTPS video URL.' });
    }
    if (video.protocol !== 'https:' || video.username || video.password || req.file) {
      return res.status(400).json({ error: 'Videos require an HTTPS link and no file.' });
    }
  } else {
    try {
      const { fileTypeFromBuffer } = await import('file-type');
      detected = req.file && (await fileTypeFromBuffer(req.file.buffer));
    } catch {
      detected = null;
    }
    const extension = req.file?.originalname?.split('.').pop()?.toLowerCase();
    if (!detected || !['pdf', 'docx', 'pptx'].includes(detected.ext) || detected.ext !== extension) {
      return res.status(400).json({
        error: `Upload a valid PDF, DOCX or PPTX file (maximum ${MAX_FILE_MB} MB). File contents must match the extension.`,
      });
    }
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const safeFileName = req.file
    ? req.file.originalname.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 150)
    : null;

  try {
    const insertedRow = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO resources (
           id, title, branch, subject, type, description,
           video_url, file_name, mime_type, file_data,
           uploaded_by, rating, rating_count, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, 0, $12)
         RETURNING id, title, branch, subject, type, description, video_url, file_name, mime_type, uploaded_by, rating, rating_count, created_at`,
        [
          id,
          title.trim(),
          branch,
          subject.trim(),
          type,
          description,
          video ? video.href : null,
          safeFileName,
          detected ? detected.mime : null,
          req.file ? req.file.buffer : null,
          req.user.uid,
          createdAt,
        ]
      );

      await client.query(
        'UPDATE users SET resources_uploaded = resources_uploaded + 1 WHERE id = $1',
        [req.user.uid]
      );

      return inserted.rows[0];
    });

    res.status(201).json({
      message: 'Resource uploaded.',
      id,
      resource: formatResource(insertedRow),
    });
  } catch (error) {
    console.error('Upload failed:', error.message);
    res.status(503).json({ error: 'Unable to save the resource. Please try again.' });
  }
};

const downloadResource = async (req, res) => {
  try {
    const result = await query(
      'SELECT file_name, mime_type, file_data FROM resources WHERE id = $1',
      [req.params.id]
    );
    const row = result.rows[0];
    if (!row || !row.file_data) {
      return res.status(404).json({ error: 'File not found.' });
    }

    res.attachment(row.file_name || 'study-material.pdf');
    res.set('Content-Type', row.mime_type || 'application/octet-stream');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "sandbox; default-src 'none'");
    res.send(Buffer.from(row.file_data));
  } catch {
    res.status(503).json({ error: 'Unable to download this file.' });
  }
};

const getRecommendedResources = async (req, res) => {
  try {
    const { branch } = req.query;
    const params = [];
    const whereClause = branch ? `WHERE branch = $1` : '';
    if (branch) params.push(branch);

    const result = await query(
      `SELECT id, title, branch, subject, type, description, video_url, file_name, mime_type, uploaded_by, rating, rating_count, created_at
       FROM resources
       ${whereClause}
       ORDER BY rating DESC, rating_count DESC, created_at DESC
       LIMIT 4`,
      params
    );

    res.status(200).json(result.rows.map(formatResource));
  } catch (error) {
    console.error('Error fetching recommended resources:', error);
    res.status(500).json({ error: 'Failed to load recommended resources' });
  }
};

module.exports = {
  getBranches,
  getAllResources,
  getResourceById,
  deleteResource,
  rateResource,
  uploadResource,
  downloadResource,
  getRecommendedResources,
};
