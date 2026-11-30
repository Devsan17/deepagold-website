import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import type { AdminIdentity } from './admin-auth.service';

const secret =
  process.env.JWT_SECRET ??
  (process.env.NODE_ENV === 'production' ? '' : randomBytes(32).toString('hex'));

if (!secret) {
  throw new Error('JWT_SECRET must be set in production.');
}

interface TokenPayload extends AdminIdentity {
  exp: number;
}

function signature(value: string) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function signAdminToken(identity: AdminIdentity) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ ...identity, exp: Math.floor(Date.now() / 1000) + 8 * 60 * 60 }),
  ).toString('base64url');
  const data = `${header}.${payload}`;
  return `${data}.${signature(data)}`;
}

export function verifyAdminToken(token: string): AdminIdentity {
  const [header, payload, receivedSignature, extra] = token.split('.');
  if (!header || !payload || !receivedSignature || extra) {
    throw new Error('Invalid token.');
  }
  const data = `${header}.${payload}`;
  const expected = Buffer.from(signature(data));
  const received = Buffer.from(receivedSignature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    throw new Error('Invalid token signature.');
  }

  const decodedHeader = JSON.parse(Buffer.from(header, 'base64url').toString('utf8')) as {
    alg?: string;
    typ?: string;
  };
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as TokenPayload;
  if (
    decodedHeader.alg !== 'HS256' ||
    decodedHeader.typ !== 'JWT' ||
    !Number.isInteger(decoded.sub) ||
    decoded.exp <= Math.floor(Date.now() / 1000)
  ) {
    throw new Error('Expired or invalid token.');
  }
  return {
    sub: decoded.sub,
    username: decoded.username,
    name: decoded.name,
    role: decoded.role,
  };
}
