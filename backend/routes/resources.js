const express = require('express');
const router = express.Router();
const { verifyToken, requireRoles, requireVerifiedEmail } = require('../middleware/authMiddleware');
const {
  upload,
  MAX_FILE_SIZE,
  MAX_FILE_MB,
  MAX_TOTAL_FILE_MB,
  MAX_TOTAL_FILE_SIZE,
  CHUNK_SIZE_BYTES,
} = require('../middleware/uploads');
const {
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
  getRecommendedResources,
  downloadResource,
} = require('../controllers/resourceController');

router.get('/upload-config', (req, res) =>
  res.json({
    maxFileBytes: MAX_TOTAL_FILE_SIZE,
    maxFileMB: MAX_TOTAL_FILE_MB,
    maxSingleRequestBytes: MAX_FILE_SIZE,
    maxSingleRequestMB: MAX_FILE_MB,
    chunkSizeBytes: CHUNK_SIZE_BYTES,
    extensions: ['pdf', 'docx', 'pptx'],
    fileUploadsEnabled: true,
  })
);
router.get('/branches', getBranches);
router.get('/recommended', getRecommendedResources);
router.get('/', getAllResources);
router.get('/:id/chunk/:index', downloadChunk);
router.get('/:id/file', downloadResource);
router.get('/:id', getResourceById);
router.post(
  '/upload-resource',
  verifyToken,
  requireRoles('Faculty', 'Admin'),
  requireVerifiedEmail,
  upload.single('file'),
  uploadResource
);
router.post(
  '/upload-init',
  verifyToken,
  requireRoles('Faculty', 'Admin'),
  requireVerifiedEmail,
  initChunkedUpload
);
router.post(
  '/:id/chunk/:index',
  verifyToken,
  requireRoles('Faculty', 'Admin'),
  requireVerifiedEmail,
  express.raw({ type: 'application/octet-stream', limit: '3mb' }),
  uploadChunk
);
router.post(
  '/:id/complete',
  verifyToken,
  requireRoles('Faculty', 'Admin'),
  requireVerifiedEmail,
  completeChunkedUpload
);
router.delete('/:id', verifyToken, requireRoles('Faculty', 'Admin'), deleteResource);
router.post('/:id/rate', verifyToken, requireVerifiedEmail, rateResource);

module.exports = router;
