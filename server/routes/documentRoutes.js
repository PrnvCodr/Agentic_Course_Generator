const express = require('express');
const multer = require('multer');
const { randomUUID } = require('node:crypto');
const { z } = require('zod');
const { requireAuth } = require('../middlewares/authMiddleware');
const { ApiError } = require('../ai/provider.ts');
const { id } = require('../validators/schemas');
const { MAX_FILE_BYTES } = require('../rag/parse.ts');
const { registerDocument, ownedCourse, removeDocument } = require('../rag/documents.ts');
const { dispatchDocument } = require('../infra/jobs.ts');
const KnowledgeDocument = require('../models/KnowledgeDocument');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 0, parts: 2 } });
const base = '/courses/:courseId/documents';
const params = z.object({ courseId: id, documentId: id.optional() });

function route(handler) {
  return async (req, res, next) => {
    try {
      const { courseId, documentId } = params.parse(req.params);
      const scope = { owner: req.auth.payload.sub, courseId };
      await ownedCourse(scope);
      await handler(req, res, scope, documentId);
    } catch (error) {
      next(error instanceof z.ZodError ? new ApiError(400, 'invalid_id', 'Invalid course or document ID.') : error);
    }
  };
}

function describe(doc) {
  const { _id, name, size, status, mode, chunkCount, failure, updatedAt, progress } = doc;
  const stalled = ['queued', 'indexing'].includes(status) && updatedAt < new Date(Date.now() - 600000);
  return { id: String(_id), name, size, status: stalled ? 'failed' : status, mode, chunkCount, progress, failure: stalled ? 'Indexing was interrupted. Re-index to retry.' : failure };
}

router.get(base, requireAuth, route(async (_req, res, scope) => {
  const documents = await KnowledgeDocument.find(scope).sort({ createdAt: -1 });
  res.json({ documents: documents.map(describe) });
}));

let activeUploads = 0;
function readUpload(req, res, next) {
  if (activeUploads >= 2) return next(new ApiError(429, 'upload_busy', 'Uploads are busy. Try again shortly.'));
  activeUploads++;
  const release = () => { activeUploads--; };
  res.once('close', release);
  upload.single('file')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      return next(new ApiError(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400, 'upload_limit', 'Upload one document up to 2 MiB.'));
    }
    next(error);
  });
}
router.post(base, requireAuth, readUpload, route(async (req, res, scope) => {
  if (!req.file?.size) throw new ApiError(400, 'missing_file', 'Choose a file to upload.');
  const { document, created } = await registerDocument(scope, req.file.originalname, req.file.buffer);
  if (created) await dispatchDocument(scope, String(document._id), document.version);
  const updated = await KnowledgeDocument.findOne({ ...scope, _id: document._id });
  res.status(created ? 201 : 200).json({ document: describe(updated) });
}));

router.post(`${base}/:documentId/reindex`, requireAuth, route(async (_req, res, scope, documentId) => {
  const version = randomUUID();
  const document = await KnowledgeDocument.findOneAndUpdate(
    { ...scope, _id: documentId, $or: [{ status: { $in: ['ready', 'failed'] } }, { status: { $in: ['indexing', 'queued'] }, updatedAt: { $lt: new Date(Date.now() - 600000) } }] },
    { version, status: 'queued', chunkCount: 0, progress: 0, chunks: [], failure: '' },
    { new: true },
  );
  if (!document) throw new ApiError(409, 'cannot_reindex', 'This document is unavailable or an indexing run is in progress.');
  await dispatchDocument(scope, documentId, version);
  res.json({ document: describe(await KnowledgeDocument.findOne({ ...scope, _id: documentId })) });
}));

router.delete(`${base}/:documentId`, requireAuth, route(async (_req, res, scope, documentId) => {
  await removeDocument(scope, documentId);
  res.status(204).end();
}));

module.exports = router;
