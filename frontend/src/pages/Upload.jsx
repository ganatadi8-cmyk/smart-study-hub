import { apiUrl } from '../services/api';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../components/StatusViews';

const DEFAULT_CHUNK_BYTES = Math.floor(2.5 * 1024 * 1024);

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const Upload = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [uploadConfig, setUploadConfig] = useState(null);
  const [configError, setConfigError] = useState('');

  const loadUploadConfig = () => {
    let active = true;
    setConfigError('');
    fetch(apiUrl('/resources/upload-config'))
      .then(async (response) => {
        if (!response.ok) throw new Error('Unable to load upload limits. Retry to enable file uploads.');
        const config = await response.json();
        if (active) setUploadConfig(config);
      })
      .catch((err) => {
        if (active) setConfigError(err.message);
      });
    return () => {
      active = false;
    };
  };

  useEffect(() => loadUploadConfig(), []);

  const [formData, setFormData] = useState({
    title: '',
    branch: 'CSE',
    subject: '',
    type: 'Notes',
    description: '',
    videoURL: '',
  });
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'type') setFile(null);
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (!selected) {
      setFile(null);
      return;
    }
    if (!uploadConfig?.fileUploadsEnabled) {
      setError('Document uploads are unavailable until file storage is enabled.');
      setFile(null);
      e.target.value = '';
      return;
    }
    if (selected.size > uploadConfig.maxFileBytes || !/\.(pdf|docx|pptx)$/i.test(selected.name)) {
      setError(`Choose a PDF, DOCX or PPTX file up to ${uploadConfig.maxFileMB} MB.`);
      setFile(null);
      e.target.value = '';
      return;
    }
    setError('');
    setFile(selected);
  };

  const uploadSingleRequest = async (token) => {
    const formDataToSend = new FormData();
    formDataToSend.append('title', formData.title.trim());
    formDataToSend.append('branch', formData.branch);
    formDataToSend.append('subject', formData.subject.trim());
    formDataToSend.append('type', formData.type);
    formDataToSend.append('description', formData.description.trim());

    if (formData.type === 'Video') {
      formDataToSend.append('videoURL', formData.videoURL.trim());
    } else if (file) {
      formDataToSend.append('file', file);
    }

    const response = await fetch(apiUrl('/resources/upload-resource'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formDataToSend,
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || 'Network error occurred during upload.');
    }
  };

  const uploadInChunks = async (token) => {
    const chunkSize = uploadConfig.chunkSizeBytes || DEFAULT_CHUNK_BYTES;
    const chunkCount = Math.ceil(file.size / chunkSize);

    const initRes = await fetch(apiUrl('/resources/upload-init'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: formData.title.trim(),
        branch: formData.branch,
        subject: formData.subject.trim(),
        type: formData.type,
        description: formData.description.trim(),
        fileName: file.name,
        fileSize: file.size,
        chunkCount,
      }),
    });

    const initData = await initRes.json().catch(() => ({}));
    if (!initRes.ok) {
      throw new Error(initData.error || 'Unable to start file upload.');
    }

    const resourceId = initData.id;
    for (let index = 0; index < chunkCount; index += 1) {
      const start = index * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunkBuffer = await file.slice(start, end).arrayBuffer();

      const chunkRes = await fetch(apiUrl(`/resources/${resourceId}/chunk/${index}`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          Authorization: `Bearer ${token}`,
        },
        body: chunkBuffer,
      });

      if (!chunkRes.ok) {
        const chunkErr = await chunkRes.json().catch(() => ({}));
        throw new Error(chunkErr.error || `Failed while uploading part ${index + 1} of ${chunkCount}.`);
      }

      setUploadProgress(Math.round(((index + 1) / chunkCount) * 95));
    }

    const completeRes = await fetch(apiUrl(`/resources/${resourceId}/complete`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const completeData = await completeRes.json().catch(() => ({}));
    if (!completeRes.ok) {
      throw new Error(completeData.error || 'Unable to finalize uploaded file.');
    }
    setUploadProgress(100);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser?.emailVerified) {
      return setError('Verify your email before uploading.');
    }
    if (!formData.title.trim() || formData.title.trim().length > 200) {
      return setError('Please provide a resource title (1–200 characters).');
    }
    if (!formData.subject.trim() || formData.subject.trim().length > 200) {
      return setError('Please provide a subject or tag (1–200 characters).');
    }
    if (formData.description.length > 5000) {
      return setError('Description must be 5,000 characters or fewer.');
    }

    if (formData.type === 'Video') {
      try {
        const parsed = new URL(formData.videoURL.trim());
        if (parsed.protocol !== 'https:') throw new Error('HTTPS required');
      } catch {
        return setError('Please enter a valid HTTPS video URL (starting with https://).');
      }
    } else if (!file) {
      return setError('Please choose a PDF, DOCX, or PPTX file to upload.');
    }

    setLoading(true);
    setUploadProgress(0);
    setError('');

    try {
      const token = await currentUser.getIdToken();
      const singleLimit = uploadConfig?.maxSingleRequestBytes || 4 * 1024 * 1024;
      if (formData.type !== 'Video' && file && file.size > singleLimit) {
        await uploadInChunks(token);
      } else {
        await uploadSingleRequest(token);
      }

      navigate(`/resources/${formData.branch.toLowerCase()}/${formData.type}`);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Upload failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="glass p-6 sm:p-10 rounded-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-400 to-blue-500" />

        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">Upload Resource</h1>
        <p className="text-slate-300 mb-6">Share your study materials with the community.</p>

        <div className="mb-6">
          <ErrorBanner
            message={error || configError}
            onRetry={configError && !uploadConfig ? loadUploadConfig : undefined}
          />
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="upload-title" className="block text-slate-200 text-sm font-medium mb-1.5">
                Resource Title
              </label>
              <input
                id="upload-title"
                type="text"
                name="title"
                required
                value={formData.title}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white placeholder-slate-400"
                placeholder="e.g. Data Structures Full Notes"
              />
            </div>

            <div>
              <label htmlFor="upload-branch" className="block text-slate-200 text-sm font-medium mb-1.5">
                Branch
              </label>
              <select
                id="upload-branch"
                name="branch"
                value={formData.branch}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white [&>option]:bg-slate-900 [&>option]:text-white"
              >
                <option value="CSE">Computer Science Engineering (CSE)</option>
                <option value="IT">Information Technology (IT)</option>
                <option value="ECE">Electronics and Communication (ECE)</option>
                <option value="EEE">Electrical Engineering (EEE)</option>
                <option value="MECH">Mechanical Engineering (MECH)</option>
                <option value="CIVIL">Civil Engineering (CIVIL)</option>
                <option value="AI">AI &amp; Data Science</option>
                <option value="AERO">Aerospace Engineering</option>
                <option value="CHEM">Chemical Engineering</option>
              </select>
            </div>

            <div>
              <label htmlFor="upload-subject" className="block text-slate-200 text-sm font-medium mb-1.5">
                Subject / Tag
              </label>
              <input
                id="upload-subject"
                type="text"
                name="subject"
                required
                value={formData.subject}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white placeholder-slate-400"
                placeholder="e.g. DBMS"
              />
            </div>

            <div>
              <label htmlFor="upload-type" className="block text-slate-200 text-sm font-medium mb-1.5">
                Resource Type
              </label>
              <select
                id="upload-type"
                name="type"
                value={formData.type}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white [&>option]:bg-slate-900 [&>option]:text-white"
              >
                <option value="Notes">Notes</option>
                <option value="PPT">PPT Presentation</option>
                <option value="Video">Video Link</option>
                <option value="Previous Paper">Previous Exam Paper</option>
              </select>
            </div>
          </div>

          {formData.type === 'Video' && (
            <div>
              <label htmlFor="upload-video" className="block text-slate-200 text-sm font-medium mb-1.5">
                Video Link (HTTPS required)
              </label>
              <input
                id="upload-video"
                type="url"
                name="videoURL"
                required
                value={formData.videoURL}
                onChange={handleChange}
                className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2.5 text-white placeholder-slate-400"
                placeholder="https://youtube.com/watch?v=..."
              />
            </div>
          )}

          <div>
            <label htmlFor="upload-desc" className="block text-slate-200 text-sm font-medium mb-1.5">
              Description
            </label>
            <textarea
              id="upload-desc"
              name="description"
              rows="4"
              value={formData.description}
              onChange={handleChange}
              className="w-full bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-white placeholder-slate-400 resize-y"
              placeholder="Provide a brief description of the contents..."
            />
          </div>

          {formData.type !== 'Video' && (
            <div>
              <label htmlFor="upload-file" className="block text-slate-200 text-sm font-medium mb-1.5">
                Upload File (PDF, PPTX, DOCX; maximum {uploadConfig?.maxFileMB ?? '…'} MB)
              </label>
              <div className="border-2 border-dashed border-white/25 hover:border-blue-500/60 rounded-xl p-6 sm:p-8 text-center transition-all bg-white/5 relative">
                <input
                  id="upload-file"
                  type="file"
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  accept=".pdf,.docx,.pptx"
                  disabled={!uploadConfig?.fileUploadsEnabled || loading}
                />
                <div className="text-slate-300 text-sm sm:text-base">
                  {file ? (
                    <span className="text-blue-400 font-semibold break-all">
                      {file.name} ({formatFileSize(file.size)})
                    </span>
                  ) : (
                    <span>Drag and drop your file here or tap to browse</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {loading && uploadProgress > 0 && (
            <div className="space-y-1.5" aria-live="polite">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Uploading chunks…</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || (formData.type !== 'Video' && (!uploadConfig || !uploadConfig.fileUploadsEnabled))}
            className="w-full min-h-[48px] bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold py-3.5 px-4 rounded-xl transition-all shadow-[0_0_15px_rgba(59,130,246,0.3)] disabled:opacity-50"
          >
            {loading
              ? uploadProgress > 0
                ? `Uploading… ${uploadProgress}%`
                : 'Uploading…'
              : formData.type !== 'Video' && !uploadConfig && !configError
                ? 'Loading upload settings…'
                : 'Submit Resource'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Upload;
