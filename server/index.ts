import express from 'express';
import { editorialTools, startEditorial } from './editorial/service.js';
import { originGuard } from './originGuard.js';
import path from 'path';
import fs from 'fs';
import { projectRoutes } from './routes/projects.js';
import { projectDashboardRoutes } from './routes/projectDashboard.js';
import { mediaRoutes } from './routes/media.js';
import { prepareVideo } from './preparation/video.js';
import { resumeVideoOptimizations } from './routes/mediaOptimization.js';
import { logDiskSpaceAtStartup } from './routes/mediaDiskGuards.js';
import { resumeLinkedImports } from './routes/mediaLink.js';
import { mouthSoundsRoutes } from './routes/mouthSounds.js';
import { clipDraftRoutes } from './routes/clipDrafts.js';
import { skipReasonRoutes } from './routes/skipReasons.js';
import { joinAudioRoutes } from './routes/joinAudio.js';
import { phoneImportRoutes, startPhoneImports } from './phoneImports.js';
import { qualityTestsRoutes } from './routes/qualityTests.js';
import { exportRoutes } from './routes/exports.js';
import { keepAwakeRoutes } from './routes/keepAwake.js';
import { presetRoutes } from './routes/presets.js';
import { metalRoutes } from './routes/metal.js';
import { obsPresetRoutes } from './routes/obsPresets.js';
import { finalizeRoutes } from './routes/finalize.js';
import { youtubeRoutes, projectYoutubeRoutes } from './routes/youtube.js';
import { APP_HOST, APP_NAME, APP_PORT, DIST_DIR } from './helpers.js';

const app = express();
app.use(originGuard);
app.use(express.json({ limit: '25mb' }));

// Mount route modules
app.get('/api/projects/:id/editorial', editorialTools);
app.use('/api/projects', projectDashboardRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/projects', mediaRoutes);
app.use('/api/projects', mouthSoundsRoutes);
app.use('/api/projects', clipDraftRoutes);
app.use('/api', skipReasonRoutes);
app.use('/api/projects', joinAudioRoutes);
app.use('/api/phone-imports', phoneImportRoutes);
app.use('/api/projects', qualityTestsRoutes);
app.use('/api/projects', exportRoutes);
app.use('/api', keepAwakeRoutes);
app.use('/api/projects', finalizeRoutes);
app.use('/api/projects', projectYoutubeRoutes);
app.use('/api/youtube', youtubeRoutes);
app.use('/api/presets', presetRoutes);
app.use('/api/metal', metalRoutes);
app.use('/api/obs-presets', obsPresetRoutes);

const serveStaticApp = process.env.CAST_SERVE_STATIC === '1' || process.env.CAST_SERVE_STATIC === 'true';
if (serveStaticApp && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/^\/(?!api(?:\/|$)).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Global error handler — returns JSON instead of Express's default HTML error page.
// Must be registered after all routes.
app.use(((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal server error';
  console.error(`[error] ${status} — ${message}`);
  res.status(status).json({ error: message });
}) as express.ErrorRequestHandler);

app.listen(APP_PORT, APP_HOST, () => {
  const baseUrl = `http://${APP_HOST}:${APP_PORT}`;
  console.log(`${APP_NAME} ${serveStaticApp ? 'app' : 'API'} -> ${baseUrl}`);
  logDiskSpaceAtStartup();
  resumeVideoOptimizations(prepareVideo);
  resumeLinkedImports();
  startEditorial();
  startPhoneImports();
});
