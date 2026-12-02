const crypto = require('node:crypto');
const path = require('node:path');
const {
  MAX_FILE_MB,
  MAX_FILE_SIZE,
  MAX_TOTAL_FILE_MB,
  MAX_TOTAL_FILE_SIZE,
  CHUNK_SIZE_BYTES,
} = require('../middleware/uploads');
const { query, withTransaction } = require('../config/db');

const VALID_BRANCHES = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI', 'AERO', 'CHEM'];
const VALID_TYPES = ['Notes', 'PPT', 'Video', 'Previous Paper'];
const VALID_EXTENSIONS = ['pdf', 'docx', 'pptx'];
const MIME_BY_EXT = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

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
    fileSize: Number(row.file_size) || 0,
    chunkCount: Number(row.chunk_count) || 0,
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
    const conditions = ["status = 'ready'"];
    const params = [];

    if (branch) {
      params.push(branch);
      conditions.push(`branch = $${params.length}`);
    }
    if (type) {
      params.push(type);
      conditions.push(`type = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const result = await query(
      `SELECT id, title, branch, subject, type, description, video_url, file_name, mime_type, file_size, chunk_count, uploaded_by, rating, rating_count, created_at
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
      `SELECT id, title, branch, subject, type, description, video_url, file_name, mime_type, file_size, chunk_count, uploaded_by, rating, rating_count, created_at
       FROM resources
       WHERE id = $1 AND status = 'ready'`,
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
        'SELECT id, uploaded_by, status FROM resources WHERE id = $1 FOR UPDATE',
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
      if (row.uploaded_by && row.status === 'ready') {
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
        "SELECT rating, rating_count FROM resources WHERE id = $1 AND status = 'ready' FOR UPDATE",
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

  if (
    ![title, subject].every((v) => typeof v === 'string' && v.trim() && v.length <= 200) ||
    !VALID_BRANCHES.includes(branch) ||
    !VALID_TYPES.includes(type) ||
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
    if (!detected || !VALID_EXTENSIONS.includes(detected.ext) || detected.ext !== extension) {
      return res.status(400).json({
        error: `Upload a valid PDF, DOCX or PPTX file (maximum ${MAX_FILE_MB} MB per single request, or ${MAX_TOTAL_FILE_MB} MB via chunked upload). File contents must match the extension.`,
      });
    }
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const safeFileName = req.file
    ? req.file.originalname.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 150)
    : null;
  const fileSize = req.file ? req.file.buffer.length : 0;

  try {
    const insertedRow = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO resources (
           id, title, branch, subject, type, description,
           video_url, file_name, mime_type, file_data, file_size, chunk_count, status,
           uploaded_by, rating, rating_count, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, 'ready', $12, 0, 0, $13)
         RETURNING id, title, branch, subject, type, description, video_url, file_name, mime_type, file_size, chunk_count, uploaded_by, rating, rating_count, created_at`,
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
          fileSize,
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

const initChunkedUpload = async (req, res) => {
  const { title, branch, subject, type, description = '', fileName, fileSize, chunkCount } = req.body || {};

  if (
    ![title, subject, fileName].every((v) => typeof v === 'string' && v.trim() && v.length <= 200) ||
    !VALID_BRANCHES.includes(branch) ||
    !VALID_TYPES.includes(type) ||
    type === 'Video' ||
    typeof description !== 'string' ||
    description.length > 5000
  ) {
    return res.status(400).json({ error: 'Invalid upload metadata.' });
  }

  const ext = path.extname(fileName).slice(1).toLowerCase();
  if (!VALID_EXTENSIONS.includes(ext)) {
    return res.status(400).json({ error: 'Only PDF, DOCX, and PPTX files are allowed.' });
  }

  if (
    typeof fileSize !== 'number' ||
    !Number.isInteger(fileSize) ||
    fileSize < 1 ||
    fileSize > MAX_TOTAL_FILE_SIZE
  ) {
    return res.status(413).json({ error: `File size must be between 1 byte and ${MAX_TOTAL_FILE_MB} MB.` });
  }

  const maxChunks = Math.ceil(MAX_TOTAL_FILE_SIZE / CHUNK_SIZE_BYTES);
  const expectedChunks = Math.ceil(fileSize / CHUNK_SIZE_BYTES);
  if (
    typeof chunkCount !== 'number' ||
    !Number.isInteger(chunkCount) ||
    chunkCount < 1 ||
    chunkCount > maxChunks ||
    chunkCount !== expectedChunks
  ) {
    return res.status(400).json({ error: 'Invalid chunk count for file size.' });
  }

  const id = crypto.randomUUID();
  const safeFileName = fileName.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 150);
  const createdAt = new Date().toISOString();

  try {
    await query(
      `INSERT INTO resources (
         id, title, branch, subject, type, description,
         file_name, mime_type, file_size, chunk_count, status,
         uploaded_by, rating, rating_count, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'uploading', $11, 0, 0, $12)`,
      [
        id,
        title.trim(),
        branch,
        subject.trim(),
        type,
        description,
        safeFileName,
        MIME_BY_EXT[ext] || 'application/octet-stream',
        fileSize,
        chunkCount,
        req.user.uid,
        createdAt,
      ]
    );
    res.status(201).json({ id, chunkSizeBytes: CHUNK_SIZE_BYTES, chunkCount });
  } catch (error) {
    console.error('Chunked upload init failed:', error.message);
    res.status(503).json({ error: 'Unable to initialize upload.' });
  }
};

const uploadChunk = async (req, res) => {
  const { id } = req.params;
  const index = Number(req.params.index);

  if (!Number.isInteger(index) || index < 0) {
    return res.status(400).json({ error: 'Invalid chunk index.' });
  }
  if (!Buffer.isBuffer(req.body) || req.body.length === 0 || req.body.length > CHUNK_SIZE_BYTES + 1024) {
    return res.status(400).json({ error: 'Invalid chunk payload.' });
  }

  try {
    const existing = await query(
      'SELECT id, file_name, chunk_count, uploaded_by, status FROM resources WHERE id = $1',
      [id]
    );
    const row = existing.rows[0];
    if (!row) return res.status(404).json({ error: 'Upload session not found.' });
    if (row.uploaded_by !== req.user.uid) return res.status(403).json({ error: 'Forbidden.' });
    if (row.status !== 'uploading') return res.status(409).json({ error: 'Upload session is already closed.' });
    if (index >= Number(row.chunk_count)) return res.status(400).json({ error: 'Chunk index out of bounds.' });

    if (index === 0) {
      let detected = null;
      try {
        const { fileTypeFromBuffer } = await import('file-type');
        detected = await fileTypeFromBuffer(req.body);
      } catch {
        detected = null;
      }
      const ext = path.extname(row.file_name || '').slice(1).toLowerCase();
      if (!detected || !VALID_EXTENSIONS.includes(detected.ext) || detected.ext !== ext) {
        await query('DELETE FROM resources WHERE id = $1', [id]);
        return res.status(400).json({
          error: `Upload a valid PDF, DOCX or PPTX file (maximum ${MAX_TOTAL_FILE_MB} MB). File contents must match the extension.`,
        });
      }
      await query('UPDATE resources SET mime_type = $1 WHERE id = $2', [detected.mime, id]);
    }

    await query(
      `INSERT INTO resource_chunks (resource_id, chunk_index, data)
       VALUES ($1, $2, $3)
       ON CONFLICT (resource_id, chunk_index) DO UPDATE SET data = EXCLUDED.data`,
      [id, index, req.body]
    );

    res.status(200).json({ ok: true, index });
  } catch (error) {
    console.error('Chunk upload failed:', error.message);
    res.status(503).json({ error: 'Unable to save file chunk.' });
  }
};

const completeChunkedUpload = async (req, res) => {
  const { id } = req.params;
  try {
    const outcome = await withTransaction(async (client) => {
      const existing = await client.query(
        'SELECT id, chunk_count, uploaded_by, status FROM resources WHERE id = $1 FOR UPDATE',
        [id]
      );
      const row = existing.rows[0];
      if (!row) return { status: 404, error: 'Upload session not found.' };
      if (row.uploaded_by !== req.user.uid) return { status: 403, error: 'Forbidden.' };
      if (row.status !== 'uploading') return { status: 409, error: 'Upload already completed.' };

      const stats = await client.query(
        'SELECT COUNT(*)::int AS cnt, COALESCE(SUM(octet_length(data)), 0)::bigint AS total_bytes FROM resource_chunks WHERE resource_id = $1',
        [id]
      );
      const count = Number(stats.rows[0].cnt);
      const totalBytes = Number(stats.rows[0].total_bytes);

      if (count !== Number(row.chunk_count)) {
        return { status: 400, error: `Missing chunks: received ${count} of ${row.chunk_count}.` };
      }
      if (totalBytes < 1 || totalBytes > MAX_TOTAL_FILE_SIZE) {
        return { status: 413, error: `Uploaded size exceeds ${MAX_TOTAL_FILE_MB} MB.` };
      }

      const updated = await client.query(
        `UPDATE resources
         SET status = 'ready', file_size = $1
         WHERE id = $2
         RETURNING id, title, branch, subject, type, description, video_url, file_name, mime_type, file_size, chunk_count, uploaded_by, rating, rating_count, created_at`,
        [totalBytes, id]
      );

      await client.query(
        'UPDATE users SET resources_uploaded = resources_uploaded + 1 WHERE id = $1',
        [req.user.uid]
      );

      return { status: 201, resource: updated.rows[0] };
    });

    if (outcome.status !== 201) {
      return res.status(outcome.status).json({ error: outcome.error });
    }

    res.status(201).json({
      message: 'Resource uploaded.',
      id,
      resource: formatResource(outcome.resource),
    });
  } catch (error) {
    console.error('Complete chunked upload failed:', error.message);
    res.status(503).json({ error: 'Unable to finalize upload.' });
  }
};

const downloadChunk = async (req, res) => {
  const { id } = req.params;
  const index = Number(req.params.index);
  if (!Number.isInteger(index) || index < 0) {
    return res.status(400).json({ error: 'Invalid chunk index.' });
  }

  try {
    const result = await query(
      `SELECT c.data
       FROM resource_chunks c
       JOIN resources r ON r.id = c.resource_id
       WHERE c.resource_id = $1 AND c.chunk_index = $2 AND r.status = 'ready'`,
      [id, index]
    );
    const row = result.rows[0];
    if (!row || !row.data) {
      return res.status(404).json({ error: 'Chunk not found.' });
    }
    res.set('Content-Type', 'application/octet-stream');
    res.set('X-Content-Type-Options', 'nosniff');
    res.send(Buffer.from(row.data));
  } catch {
    res.status(503).json({ error: 'Unable to download file chunk.' });
  }
};

const downloadResource = async (req, res) => {
  try {
    const result = await query(
      "SELECT file_name, mime_type, file_data, file_size, chunk_count FROM resources WHERE id = $1 AND status = 'ready'",
      [req.params.id]
    );
    const row = result.rows[0];
    if (!row) {
      return res.status(404).json({ error: 'File not found.' });
    }

    if (row.file_data) {
      res.attachment(row.file_name || 'study-material.pdf');
      res.set('Content-Type', row.mime_type || 'application/octet-stream');
      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Content-Security-Policy', "sandbox; default-src 'none'");
      return res.send(Buffer.from(row.file_data));
    }

    if (Number(row.chunk_count) > 0) {
      if (Number(row.file_size) > MAX_FILE_SIZE) {
        return res.status(413).json({
          error: `Files larger than ${MAX_FILE_MB} MB must be downloaded in chunks from the resource page.`,
        });
      }
      const chunks = await query(
        'SELECT data FROM resource_chunks WHERE resource_id = $1 ORDER BY chunk_index ASC',
        [req.params.id]
      );
      if (chunks.rows.length !== Number(row.chunk_count)) {
        return res.status(404).json({ error: 'File chunks incomplete.' });
      }
      const combined = Buffer.concat(chunks.rows.map((c) => Buffer.from(c.data)));
      res.attachment(row.file_name || 'study-material.pdf');
      res.set('Content-Type', row.mime_type || 'application/octet-stream');
      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Content-Security-Policy', "sandbox; default-src 'none'");
      return res.send(combined);
    }

    return res.status(404).json({ error: 'File not found.' });
  } catch {
    res.status(503).json({ error: 'Unable to download this file.' });
  }
};

const getRecommendedResources = async (req, res) => {
  try {
    const { branch } = req.query;
    const params = [];
    const conditions = ["status = 'ready'"];
    if (branch) {
      params.push(branch);
      conditions.push(`branch = $${params.length}`);
    }
    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const result = await query(
      `SELECT id, title, branch, subject, type, description, video_url, file_name, mime_type, file_size, chunk_count, uploaded_by, rating, rating_count, created_at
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
  initChunkedUpload,
  uploadChunk,
  completeChunkedUpload,
  downloadChunk,
  downloadResource,
  getRecommendedResources,
};
