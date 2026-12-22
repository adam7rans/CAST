import { Router } from 'express';
import { readProject } from '../helpers.js';
import { ReasonError, readSkipReasons, saveSkipReason } from '../editorial/skipReasons.js';
import { tasteSummary } from '../editorial/taste.js';

export const skipReasonRoutes = Router();

skipReasonRoutes.get('/projects/:id/skip-reasons', (req, res) => {
  const id = String(req.params.id);
  res.set('Cache-Control', 'no-store');
  if (!/^[a-z0-9-]+$/.test(id) || !readProject(id)) {
    res.sendStatus(404);
    return;
  }
  res.json({ reasons: readSkipReasons(id) });
});

skipReasonRoutes.post('/projects/:id/skip-reasons', (req, res) => {
  try {
    res.json({ reasons: saveSkipReason(String(req.params.id), req.body ?? {}) });
  } catch (error) {
    if (error instanceof ReasonError) res.status(400).json({ error: error.message });
    else res.status(500).json({ error: 'Could not save the reason' });
  }
});

skipReasonRoutes.get('/taste', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    res.json(tasteSummary());
  } catch {
    res.status(503).json({ error: 'Editing history unavailable' });
  }
});
