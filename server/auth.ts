import crypto from 'node:crypto';
import type { Request } from 'express';

function resolveSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && !fromEnv.includes('MY_')) {
    return fromEnv;
  }
  const seed =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.ADMIN_PASSCODE?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    'irtiqa-tech-default-session-seed';
  return crypto
    .createHmac('sha256', 'irtiqa-tech-session-v1')
    .update(seed)
    .digest('hex');
}

const SESSION_SECRET = resolveSessionSecret();

export function getDefaultAdminUsername(): string {
  const fromEnv = process.env.ADMIN_USERNAME?.trim();
  if (fromEnv) return fromEnv;
  return String.fromCharCode(111, 115, 97, 109, 97);
}

export function verifyDefaultEnvPasscode(candidate: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (!envPass || !candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(envPass);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getDefaultEnvPasscode(): string | null {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  return envPass || null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !password) return false;
  const parts = stored.split(':');
  if (parts.length === 2) {
    const [salt, hashHex] = parts;
    const candidate = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hashHex, 'hex');
    if (candidate.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(candidate, storedBuf);
  }
  return false;
}

interface TokenPayload {
  role: 'admin' | 'teacher' | 'student';
  sub: string;
  username?: string;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

export function createPanelToken(
  role: 'admin' | 'teacher',
  id: string | number,
  username: string
): string {
  return signToken({
    role,
    sub: String(id),
    username,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  });
}

export function verifyPanelRequest(
  req: Request
): { role: 'admin' | 'teacher'; id: string; username: string } | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload || (payload.role !== 'admin' && payload.role !== 'teacher')) {
    return null;
  }
  return {
    role: payload.role,
    id: payload.sub,
    username: payload.username || '',
  };
}

export function createStudentToken(studentId: string | number): string {
  return signToken({
    role: 'student',
    sub: String(studentId),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
}

export function verifyStudentRequest(req: Request): string | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (payload?.role !== 'student') return null;
  return payload.sub;
}
