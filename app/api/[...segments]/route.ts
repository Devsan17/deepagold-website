import { NextRequest, NextResponse } from 'next/server';
import {
  createBanner,
  deleteBanner,
  listAdminBanners,
  listPublicBanners,
  updateBanner,
} from '../../../lib/server/banners';
import {
  ApiError,
  calculateRate,
  createCategory,
  createInquiry,
  createProduct,
  createRate,
  createService,
  deleteCategory,
  deleteInquiry,
  deleteProduct,
  deleteRate,
  deleteService,
  getAdminDashboard,
  getAdminProduct,
  getAdminSettings,
  getPublicCategories,
  getPublicProduct,
  getPublicRates,
  getPublicServices,
  getPublicSettings,
  listAdminCategories,
  listAdminProducts,
  listAdminRates,
  listAdminServices,
  listInquiries,
  listPublicProducts,
  saveSettings,
  signInAdmin,
  updateCategory,
  updateInquiryStatus,
  updateProduct,
  updateProductFlags,
  updateQuickRates,
  updateRates,
  updateService,
  verifyAdminSession,
} from '../../../lib/server/firestore-api';

type RouteContext = { params: Promise<{ segments: string[] }> };

export const runtime = 'nodejs';

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

function parseId(value: string) {
  const id = Number(value);
  if (!Number.isInteger(id)) throw new ApiError('Validation failed (numeric string is expected).', 400);
  return id;
}

async function bodyOf(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new ApiError('Invalid JSON body.', 400);
    }
    return body as Record<string, unknown>;
  } catch {
    throw new ApiError('Invalid JSON body.', 400);
  }
}

async function formDataOf(request: NextRequest) {
  try {
    return await request.formData();
  } catch {
    throw new ApiError('Invalid multipart form data.', 400);
  }
}

function setSessionCookie(response: NextResponse, token: string, clear = false) {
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
  const query = request.nextUrl.searchParams;

  if (segments.length === 1 && segments[0] === 'health' && method === 'GET') {
    return json({ success: true, message: 'Deepa Gold API is running' });
  }
  if (segments.length === 1 && segments[0] === 'categories' && method === 'GET') {
    return json(await getPublicCategories());
  }
  if (segments.length === 1 && segments[0] === 'services' && method === 'GET') {
    return json(await getPublicServices());
  }
  if (segments.length === 1 && segments[0] === 'settings' && method === 'GET') {
    return json(await getPublicSettings());
  }
  if (segments.length === 1 && segments[0] === 'banners' && method === 'GET') {
    return json(await listPublicBanners());
  }
  if (segments[0] === 'products') {
    if (segments.length === 1 && method === 'GET') {
      return json(await listPublicProducts(query));
    }
    if (segments.length === 2 && method === 'GET') {
      return json(await getPublicProduct(segments[1]));
    }
  }
  if (segments.length === 1 && segments[0] === 'rates' && method === 'GET') {
    if (query.get('action') === 'calculate') return json(await calculateRate(query));
    return json(await getPublicRates());
  }
  if (segments.length === 1 && segments[0] === 'inquiries' && method === 'POST') {
    const body = await bodyOf(request);
    if (typeof body.name !== 'string' || !body.name.trim()
      || typeof body.phone !== 'string' || !body.phone.trim()) {
      throw new ApiError('Name and Phone Number are required.', 400);
    }
    if (body.email && (typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email))) {
      throw new ApiError('email must be an email', 400);
    }
    if (body.product_id !== undefined && body.product_id !== ''
      && !/^\d+$/.test(String(body.product_id))) {
      throw new ApiError('product_id must be a number string', 400);
    }
    return json(await createInquiry(body));
  }

  if (segments[0] === 'admin') {
    if (segments[1] === 'auth' && segments[2] === 'login' && segments.length === 3 && method === 'POST') {
      const body = await bodyOf(request);
      if (typeof body.username !== 'string' || !body.username.trim()
        || typeof body.password !== 'string' || !body.password) {
        throw new ApiError('Username and password are required.', 401);
      }
      const result = await signInAdmin(body.username, body.password);
      const response = json({ success: true, admin: result.admin });
      response.headers.set('Cache-Control', 'no-store');
      setSessionCookie(response, result.sessionCookie);
      return response;
    }
    if (segments[1] === 'auth' && segments[2] === 'logout' && segments.length === 3 && method === 'POST') {
      const response = json({ success: true });
      setSessionCookie(response, '', true);
      return response;
    }
    if (segments[1] === 'auth' && segments[2] === 'me' && segments.length === 3 && method === 'GET') {
      const admin = await verifyAdminSession(request.cookies.get('deepa_gold_admin')?.value);
      return json({ success: true, admin });
    }

    await verifyAdminSession(request.cookies.get('deepa_gold_admin')?.value);
    const path = segments.slice(1);
    const resource = path[0];
    if (path.length === 1 && resource === 'dashboard' && method === 'GET') {
      return json(await getAdminDashboard());
    }
    if (path.length === 2 && resource === 'dashboard' && path[1] === 'rates' && method === 'PATCH') {
      return json(await updateQuickRates(await bodyOf(request)));
    }
    if (resource === 'products') {
      if (path.length === 1 && method === 'GET') {
        return json(await listAdminProducts(query.get('q') ?? '', query.get('category') ?? 'all'));
      }
      if (path.length === 1 && method === 'POST') return json(await createProduct(await formDataOf(request)));
      if (path.length === 2 && method === 'GET') return json(await getAdminProduct(parseId(path[1])));
      if (path.length === 2 && method === 'PATCH') return json(await updateProduct(parseId(path[1]), await formDataOf(request)));
      if (path.length === 3 && path[2] === 'flags' && method === 'PATCH') {
        return json(await updateProductFlags(parseId(path[1]), await bodyOf(request)));
      }
      if (path.length === 2 && method === 'DELETE') return json(await deleteProduct(parseId(path[1])));
    }
    if (resource === 'categories') {
      if (path.length === 1 && method === 'GET') return json(await listAdminCategories());
      if (path.length === 1 && method === 'POST') return json(await createCategory(await formDataOf(request)));
      if (path.length === 2 && method === 'PATCH') return json(await updateCategory(parseId(path[1]), await formDataOf(request)));
      if (path.length === 2 && method === 'DELETE') return json(await deleteCategory(parseId(path[1])));
    }
    if (resource === 'services') {
      if (path.length === 1 && method === 'GET') return json(await listAdminServices());
      if (path.length === 1 && method === 'POST') return json(await createService(await formDataOf(request)));
      if (path.length === 2 && method === 'PATCH') return json(await updateService(parseId(path[1]), await formDataOf(request)));
      if (path.length === 2 && method === 'DELETE') return json(await deleteService(parseId(path[1])));
    }
    if (resource === 'banners') {
      if (path.length === 1 && method === 'GET') return json(await listAdminBanners());
      if (path.length === 1 && method === 'POST') return json(await createBanner(await formDataOf(request)));
      if (path.length === 2 && method === 'PATCH') {
        return json(await updateBanner(parseId(path[1]), await formDataOf(request)));
      }
      if (path.length === 2 && method === 'DELETE') return json(await deleteBanner(parseId(path[1])));
    }
    if (resource === 'rates') {
      if (path.length === 1 && method === 'GET') return json(await listAdminRates());
      if (path.length === 1 && method === 'POST') return json(await createRate(await bodyOf(request)));
      if (path.length === 1 && method === 'PUT') return json(await updateRates(await bodyOf(request)));
      if (path.length === 2 && method === 'DELETE') return json(await deleteRate(parseId(path[1])));
    }
    if (resource === 'inquiries') {
      if (path.length === 1 && method === 'GET') {
        return json(await listInquiries(query.get('status') ?? 'all'));
      }
      if (path.length === 2 && method === 'PATCH') {
        const body = await bodyOf(request);
        return json(await updateInquiryStatus(parseId(path[1]), typeof body.status === 'string' ? body.status : ''));
      }
      if (path.length === 2 && method === 'DELETE') return json(await deleteInquiry(parseId(path[1])));
    }
    if (resource === 'settings') {
      if (path.length === 1 && method === 'GET') return json(await getAdminSettings());
      if (path.length === 1 && method === 'PUT') return json(await saveSettings(await bodyOf(request)));
    }
  }

  return json({ statusCode: 404, message: 'Not Found' }, 404);
}

async function route(request: NextRequest, context: RouteContext) {
  try {
    const { segments } = await context.params;
    return await handle(request, segments);
  } catch (error) {
    if (error instanceof ApiError) {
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
