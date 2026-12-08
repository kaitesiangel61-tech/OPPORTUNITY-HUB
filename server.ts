import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  detectFeeWarnings,
  FIELD_LIMITS,
  getYouTubeEmbedUrl,
  PATTERNS,
} from './src/lib/validation.ts';
import { extractOpportunityFromSearchQuery } from './server-gemini.ts';

interface FirebaseAppletConfig {
  projectId?: string;
}

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    if (!raw.projectId || raw.projectId === 'remixed-project-id') return null;
    return raw.projectId;
  } catch {
    return null;
  }
}

const projectId = loadFirebaseProjectId();
const adminApp = projectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId })
  : null;

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

function isBlockedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }

  // Block IPv4 private/link-local/loopback literals
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  return false;
}

function isSafeOfficialHttpsUrl(rawUrl: string): boolean {
  if (
    rawUrl.length < FIELD_LIMITS.OPP_LINK_MIN ||
    rawUrl.length > FIELD_LIMITS.OPP_LINK_MAX ||
    !PATTERNS.HTTPS_URL.test(rawUrl)
  ) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (isBlockedPrivateHost(parsed.hostname)) return false;
    return parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

async function requireVerifiedFirebaseToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase project configuration is missing on the server.' });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    if (decoded.email_verified !== true) {
      res.status(403).json({ error: 'Please verify your email address before continuing.' });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
}

function isAdminRequest(req: Request): boolean {
  const hostHeader = String(req.get('x-forwarded-host') || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (hostHeader.startsWith('admin.')) {
    return true;
  }
  return req.path === '/admin' || req.path === '/admin.html' || req.path.startsWith('/admin/');
}

const EXTRACT_WINDOW_MS = 10 * 60 * 1000;
const EXTRACT_MAX_REQUESTS = 15;
const extractRateMap = new Map<string, { count: number; resetAt: number }>();

function checkExtractRateLimit(uid: string): boolean {
  const now = Date.now();
  const entry = extractRateMap.get(uid);
  if (!entry || now > entry.resetAt) {
    extractRateMap.set(uid, { count: 1, resetAt: now + EXTRACT_WINDOW_MS });
    return true;
  }
  if (entry.count >= EXTRACT_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'opportunity-hub',
      firebaseConfigured: Boolean(projectId),
    });
  });

  app.get(
    '/api/auth/me',
    requireVerifiedFirebaseToken,
    (req: AuthenticatedRequest, res: Response) => {
      res.json({
        uid: req.user?.uid,
        email: req.user?.email ?? null,
        emailVerified: Boolean(req.user?.email_verified),
        name: req.user?.name ?? null,
      });
    }
  );

  app.post(
    '/api/opportunities/validate',
    requireVerifiedFirebaseToken,
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ ok: false, error: 'Invalid request payload.' });
        return;
      }

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const type = typeof body.type === 'string' ? body.type : '';
      const location = typeof body.location === 'string' ? body.location.trim() : '';
      const country = typeof body.country === 'string' ? body.country.trim() : '';
      const deadlineDate = typeof body.deadlineDate === 'string' ? body.deadlineDate.trim() : '';
      const eligibility = typeof body.eligibility === 'string' ? body.eligibility.trim() : '';
      const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
      const officialLink = typeof body.officialLink === 'string' ? body.officialLink.trim() : '';
      const videoUrl = typeof body.videoUrl === 'string' ? body.videoUrl.trim() : '';
      const organizationName =
        typeof body.organizationName === 'string' ? body.organizationName.trim() : '';

      if (title.length < FIELD_LIMITS.OPP_TITLE_MIN || title.length > FIELD_LIMITS.OPP_TITLE_MAX) {
        res.status(400).json({
          ok: false,
          error: `Title must be between ${FIELD_LIMITS.OPP_TITLE_MIN} and ${FIELD_LIMITS.OPP_TITLE_MAX} characters.`,
        });
        return;
      }

      if (!['education', 'work', 'internships'].includes(type)) {
        res.status(400).json({ ok: false, error: 'Invalid opportunity type.' });
        return;
      }

      if (
        body.remoteMode !== undefined &&
        !['onsite', 'remote', 'both'].includes(String(body.remoteMode))
      ) {
        res.status(400).json({ ok: false, error: 'Invalid remote participation option.' });
        return;
      }

      if (
        location.length < FIELD_LIMITS.OPP_LOCATION_MIN ||
        location.length > FIELD_LIMITS.OPP_LOCATION_MAX ||
        country.length < FIELD_LIMITS.OPP_COUNTRY_MIN ||
        country.length > FIELD_LIMITS.OPP_COUNTRY_MAX
      ) {
        res.status(400).json({ ok: false, error: 'Invalid location or country length.' });
        return;
      }

      const parsedDeadline = new Date(`${deadlineDate}T23:59:59`);
      if (!deadlineDate || Number.isNaN(parsedDeadline.getTime())) {
        res.status(400).json({ ok: false, error: 'Invalid deadline date.' });
        return;
      }

      if (
        eligibility.length < FIELD_LIMITS.OPP_ELIGIBILITY_MIN ||
        eligibility.length > FIELD_LIMITS.OPP_ELIGIBILITY_MAX
      ) {
        res.status(400).json({
          ok: false,
          error: `Eligibility must be between ${FIELD_LIMITS.OPP_ELIGIBILITY_MIN} and ${FIELD_LIMITS.OPP_ELIGIBILITY_MAX} characters.`,
        });
        return;
      }

      if (
        summary.length < FIELD_LIMITS.OPP_SUMMARY_MIN ||
        summary.length > FIELD_LIMITS.OPP_SUMMARY_MAX
      ) {
        res.status(400).json({
          ok: false,
          error: `Summary must be between ${FIELD_LIMITS.OPP_SUMMARY_MIN} and ${FIELD_LIMITS.OPP_SUMMARY_MAX} characters.`,
        });
        return;
      }

      if (!isSafeOfficialHttpsUrl(officialLink)) {
        res.status(400).json({
          ok: false,
          error: 'Official link must be a valid public https:// URL.',
        });
        return;
      }

      if (videoUrl) {
        if (videoUrl.length > FIELD_LIMITS.OPP_VIDEO_MAX || !getYouTubeEmbedUrl(videoUrl)) {
          res.status(400).json({
            ok: false,
            error: 'Video URL must be a valid https://youtube.com or https://youtu.be link.',
          });
          return;
        }
      }

      if (organizationName.length > FIELD_LIMITS.OPP_ORG_NAME_MAX) {
        res.status(400).json({
          ok: false,
          error: `Organization name must be ${FIELD_LIMITS.OPP_ORG_NAME_MAX} characters or fewer.`,
        });
        return;
      }

      // Detect fee-related phrases so moderators can review disclosed fees from verified users
      const feeHits = detectFeeWarnings({ title, summary, eligibility });

      res.json({
        ok: true,
        validatedByUid: req.user?.uid,
        feeHits,
        embedUrl: getYouTubeEmbedUrl(videoUrl),
      });
    }
  );

  app.post(
    '/api/opportunities/extract',
    requireVerifiedFirebaseToken,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.user?.uid;
      if (!uid || !checkExtractRateLimit(uid)) {
        res.status(429).json({
          ok: false,
          error: 'Too many extraction requests. Please wait a few minutes and try again.',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const query = typeof body?.query === 'string' ? body.query.trim() : '';
      if (query.length < 3 || query.length > 500) {
        res.status(400).json({
          ok: false,
          error: 'Please enter a search phrase or official link between 3 and 500 characters.',
        });
        return;
      }

      try {
        const extracted = await extractOpportunityFromSearchQuery(query);
        res.json({ ok: true, data: extracted });
      } catch (err: unknown) {
        console.error('[api/opportunities/extract] error:', err);
        const message = err instanceof Error ? err.message : 'Unable to extract details right now.';
        if (
          message.includes('GEMINI_API_KEY') ||
          message.includes('API_KEY_INVALID') ||
          message.includes('PERMISSION_DENIED')
        ) {
          res.status(503).json({
            ok: false,
            error: 'AI extraction is not configured or key permissions failed. Please check Settings > Secrets.',
          });
          return;
        }
        if (message.includes('503') || message.includes('UNAVAILABLE') || message.includes('high demand')) {
          res.status(503).json({
            ok: false,
            error: 'The AI model is experiencing temporary high demand. Please click Search & Extract again in a moment.',
          });
          return;
        }
        if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
          res.status(429).json({
            ok: false,
            error: 'AI extraction rate limit reached. Please wait a moment and try again, or fill in the form manually.',
          });
          return;
        }
        res.status(502).json({
          ok: false,
          error: 'Could not extract opportunity details from that search. Try a clearer name or official URL.',
        });
      }
    }
  );

  // Return JSON 404 for unknown /api routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      try {
        const htmlFile = isAdminRequest(req) ? 'admin.html' : 'index.html';
        const templatePath = path.resolve(process.cwd(), htmlFile);
        const rawTemplate = fs.readFileSync(templatePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      const htmlFile = isAdminRequest(req) ? 'admin.html' : 'index.html';
      res.sendFile(path.join(distDir, htmlFile));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Opportunity Hub server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Opportunity Hub server:', err);
  process.exit(1);
});
