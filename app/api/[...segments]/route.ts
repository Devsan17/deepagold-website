import '../../../lib/server/config';
import { NextRequest, NextResponse } from 'next/server';
import type { AdminIdentity } from '../../../lib/server/admin/admin-auth.service';
import { verifyAdminToken } from '../../../lib/server/admin/admin-token';
import { HttpError, UnauthorizedException } from '../../../lib/server/errors';
import { getServices } from '../../../lib/server/services';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ segments: string[] }> };

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

function parseId(value: string) {
  const id = Number(value);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Validation failed (numeric string is expected).');
  return id;
}

async function bodyOf(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new HttpError(400, 'Invalid JSON body.');
    }
    return body as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'Invalid JSON body.');
  }
}

function adminIdentity(request: NextRequest): AdminIdentity {
  const token = request.cookies.get('deepa_gold_admin')?.value;
  if (!token) throw new UnauthorizedException('Please sign in to continue.');
  try {
    return verifyAdminToken(token);
  } catch {
    throw new UnauthorizedException('Your admin session has expired.');
  }
}

function sessionCookie(response: NextResponse, token: string, clear = false) {
  response.cookies.set('deepa_gold_admin', token, {
    path: '/api/admin',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: clear ? 0 : 8 * 60 * 60,
    secure: process.env.NODE_ENV === 'production',
  });
}

async function handle(request: NextRequest, segments: string[]) {
  const method = request.method;
  const { admin, auth, inquiries, products, public: publicApi, rates } = await getServices();

  if (segments.length === 1 && segments[0] === 'health' && method === 'GET') {
    return json({ success: true, message: 'Deepa Gold API is running' });
  }
  if (segments.length === 1 && segments[0] === 'categories' && method === 'GET') {
    return json(await publicApi.getCategories());
  }
  if (segments.length === 1 && segments[0] === 'services' && method === 'GET') {
    return json(await publicApi.getServices());
  }
  if (segments.length === 1 && segments[0] === 'settings' && method === 'GET') {
    return json(await publicApi.getSettings());
  }
  if (segments[0] === 'products') {
    if (segments.length === 1 && method === 'GET') {
      const query = request.nextUrl.searchParams;
      const page = Number(query.get('page') ?? '1');
      const limit = Number(query.get('limit') ?? '12');
      return json(await products.list({
        action: query.get('action') ?? 'list',
        search: query.get('search') || query.get('q') || '',
        category: query.get('category') ?? '',
        purity: query.get('purity') ?? '',
        metal: query.get('metal') ?? '',
        minPrice: Number(query.get('min_price') ?? '0'),
        maxPrice: Number(query.get('max_price') ?? '0'),
        sort: query.get('sort') ?? 'newest',
        page: Number.isFinite(page) ? Math.max(1, page) : 1,
        limit: Number.isFinite(limit) ? Math.max(1, Math.min(50, limit)) : 12,
      }));
    }
    if (segments.length === 2 && method === 'GET') {
      return json(await products.getBySlug(segments[1]));
    }
  }
  if (segments.length === 1 && segments[0] === 'rates' && method === 'GET') {
    const query = request.nextUrl.searchParams;
    if (query.get('action') === 'calculate') {
      return json(await rates.calculate(
        Number(query.get('weight') ?? '1'),
        query.get('purity') ?? '22K',
        Number(query.get('making_percent') ?? '12'),
      ));
    }
    return json(await rates.getAll());
  }
  if (segments.length === 1 && segments[0] === 'inquiries' && method === 'POST') {
    const body = await bodyOf(request);
    if (typeof body.name !== 'string' || !body.name.trim() || typeof body.phone !== 'string' || !body.phone.trim()) {
      throw new HttpError(400, 'Name and Phone Number are required.');
    }
    if (body.email && (typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email))) {
      throw new HttpError(400, 'email must be an email');
    }
    if (body.product_id !== undefined && body.product_id !== '' && !/^\d+$/.test(String(body.product_id))) {
      throw new HttpError(400, 'product_id must be a number string');
    }
    return json(await inquiries.create(body));
  }
  if (segments[0] === 'admin') {
    if (segments[1] === 'auth' && segments[2] === 'login' && segments.length === 3 && method === 'POST') {
      const body = await bodyOf(request);
      if (typeof body.username !== 'string' || !body.username.trim() || typeof body.password !== 'string' || !body.password) {
        throw new UnauthorizedException('Username and password are required.');
      }
      const result = await auth.login(body.username, body.password);
      const response = json({ success: true, admin: result.admin });
      response.headers.set('Cache-Control', 'no-store');
      sessionCookie(response, result.token);
      return response;
    }
    if (segments[1] === 'auth' && segments[2] === 'logout' && segments.length === 3 && method === 'POST') {
      const response = json({ success: true });
      sessionCookie(response, '', true);
      return response;
    }
    if (segments[1] === 'auth' && segments[2] === 'me' && segments.length === 3 && method === 'GET') {
      return json({ success: true, admin: adminIdentity(request) });
    }

    adminIdentity(request);
    const path = segments.slice(1);
    const resource = path[0];
    if (path.length === 1 && resource === 'dashboard' && method === 'GET') return json(await admin.getDashboard());
    if (path.length === 2 && resource === 'dashboard' && path[1] === 'rates' && method === 'PATCH') {
      return json(await admin.updateQuickRates(await bodyOf(request)));
    }
    if (resource === 'products') {
      if (path.length === 1 && method === 'GET') {
        const query = request.nextUrl.searchParams;
        return json(await admin.listProducts(query.get('q') ?? '', query.get('category') ?? 'all'));
      }
      if (path.length === 1 && method === 'POST') return json(await admin.createProduct(await bodyOf(request)));
      if (path.length === 2 && method === 'GET') return json(await admin.getProduct(parseId(path[1])));
      if (path.length === 2 && method === 'PATCH') return json(await admin.updateProduct(parseId(path[1]), await bodyOf(request)));
      if (path.length === 3 && path[2] === 'flags' && method === 'PATCH') return json(await admin.updateProductFlags(parseId(path[1]), await bodyOf(request)));
      if (path.length === 2 && method === 'DELETE') return json(await admin.deleteProduct(parseId(path[1])));
    }
    if (resource === 'categories') {
      if (path.length === 1 && method === 'GET') return json(await admin.listCategories());
      if (path.length === 1 && method === 'POST') return json(await admin.createCategory(await bodyOf(request)));
      if (path.length === 2 && method === 'PATCH') return json(await admin.updateCategory(parseId(path[1]), await bodyOf(request)));
      if (path.length === 2 && method === 'DELETE') return json(await admin.deleteCategory(parseId(path[1])));
    }
    if (resource === 'services') {
      if (path.length === 1 && method === 'GET') return json(await admin.listServices());
      if (path.length === 1 && method === 'POST') return json(await admin.createService(await bodyOf(request)));
      if (path.length === 2 && method === 'PATCH') return json(await admin.updateService(parseId(path[1]), await bodyOf(request)));
      if (path.length === 2 && method === 'DELETE') return json(await admin.deleteService(parseId(path[1])));
    }
    if (resource === 'rates') {
      if (path.length === 1 && method === 'GET') return json(await admin.listAllRates());
      if (path.length === 1 && method === 'POST') return json(await admin.createRate(await bodyOf(request)));
      if (path.length === 1 && method === 'PUT') {
        const body = await bodyOf(request);
        const rateRows = Array.isArray(body.rates) ? body.rates as Array<Record<string, unknown>> : [];
        return json(await admin.updateRates(rateRows));
      }
      if (path.length === 2 && method === 'DELETE') {
        return json(await admin.deleteRate(parseId(path[1])));
      }
    }
    if (resource === 'inquiries') {
      if (path.length === 1 && method === 'GET') return json(await admin.listInquiries(request.nextUrl.searchParams.get('status') ?? 'all'));
      if (path.length === 2 && method === 'PATCH') {
        const body = await bodyOf(request);
        return json(await admin.updateInquiryStatus(parseId(path[1]), typeof body.status === 'string' ? body.status : ''));
      }
      if (path.length === 2 && method === 'DELETE') return json(await admin.deleteInquiry(parseId(path[1])));
    }
    if (resource === 'settings') {
      if (path.length === 1 && method === 'GET') return json(await admin.listSettings());
      if (path.length === 1 && method === 'PUT') return json(await admin.saveSettings(await bodyOf(request)));
    }
  }

  return json({ statusCode: 404, message: 'Not Found' }, 404);
}

async function route(request: NextRequest, context: RouteContext) {
  try {
    const { segments } = await context.params;
    return await handle(request, segments);
  } catch (error) {
    if (error instanceof HttpError) {
      return json({ statusCode: error.status, message: error.message }, error.status);
    }
    console.error('API request failed.', error);
    return json({ statusCode: 500, message: 'Internal Server Error' }, 500);
  }
}

export const GET = route;
export const POST = route;
export const PUT = route;
export const PATCH = route;
export const DELETE = route;
