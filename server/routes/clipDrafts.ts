import { Router, type Request, type Response } from 'express';
import { readProject } from '../helpers.js';
import { DraftError, createRequest, draftState, importAnswer, reviewDraft } from '../clipFinder/service.js';
import { queueAutoClips, setAutoEnabled } from '../clipFinder/agent.js';

export const clipDraftRoutes = Router();
const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/;

function handle(task: (id: string, req: Request) => unknown) {
  return (req: Request, res: Response) => {
    const id = String(req.params.id);
    res.set('Cache-Control', 'no-store');
    if (!SAFE_ID.test(id) || !readProject(id)) return void res.status(404).json({ error: 'Project not found' });
    try {
      res.json(task(id, req));
    } catch (error) {
      if (!(error instanceof DraftError)) throw error;
      res.status(error.status).json({ error: error.message, ...error.extra });
    }
  };
}

clipDraftRoutes.get('/:id/clip-drafts', handle((id) => draftState(id)));
clipDraftRoutes.post('/:id/clip-drafts/request', handle((id) => createRequest(id)));
clipDraftRoutes.post(
  '/:id/clip-drafts/answer',
  handle((id, req) => importAnswer(id, typeof req.body?.text === 'string' ? req.body.text.slice(0, 2_000_000) : null)),
);
clipDraftRoutes.post(
  '/:id/clip-drafts/:draft/review',
  handle((id, req) => reviewDraft(id, String(req.params.draft), req.body?.action, req.body?.reason)),
);

// Ask Claude Code now, e.g. after signing it in or to try again.
clipDraftRoutes.post('/:id/clip-drafts/auto', handle((id) => {
  void queueAutoClips(id, true);
  return draftState(id);
}));
// Whether new recordings get clips found automatically.
clipDraftRoutes.post('/:id/clip-drafts/auto-setting', handle((id, req) => {
  if (typeof req.body?.enabled !== 'boolean') throw new DraftError(400, 'Say whether automatic clip finding is on.');
  setAutoEnabled(req.body.enabled);
  return draftState(id);
}));
