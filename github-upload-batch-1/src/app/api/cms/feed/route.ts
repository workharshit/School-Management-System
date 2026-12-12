import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import {
  deleteFirestoreDocWithToken,
  getServiceAccountAccessToken,
  listFirestoreCollectionWithToken,
  sendFcmTopicNotification,
  setFirestoreDocWithToken,
} from '@/lib/firebase/serverAdmin';
import { verifySessionToken } from '@/lib/security/sessionToken';

const CMS_CACHE_FILE = path.join(
  process.env.VERCEL ? '/tmp' : process.cwd(),
  '.school-cms-feed.json'
);

interface CmsCache {
  news: any[];
  circulars: any[];
  campusPosts: any[];
  gallery: any[];
}

function readCmsCache(): CmsCache {
  try {
    if (fs.existsSync(CMS_CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CMS_CACHE_FILE, 'utf-8'));
      return {
        news: Array.isArray(parsed?.news) ? parsed.news : [],
        circulars: Array.isArray(parsed?.circulars) ? parsed.circulars : [],
        campusPosts: Array.isArray(parsed?.campusPosts) ? parsed.campusPosts : [],
        gallery: Array.isArray(parsed?.gallery) ? parsed.gallery : [],
      };
    }
  } catch {
    // ignore corrupt cache
  }
  return { news: [], circulars: [], campusPosts: [], gallery: [] };
}

function writeCmsCache(cache: CmsCache): void {
  try {
    fs.writeFileSync(CMS_CACHE_FILE, JSON.stringify(cache), 'utf-8');
  } catch (err) {
    console.warn('[api/cms/feed] cache write failed:', err);
  }
}

function sortNewest<T extends { createdAt?: string; id?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const ta = a.createdAt || a.id || '';
    const tb = b.createdAt || b.id || '';
    return tb.localeCompare(ta);
  });
}

export async function GET() {
  const cache = readCmsCache();
  const adminAuth = await getServiceAccountAccessToken();
  const token = adminAuth?.accessToken || '';

  const [newsRes, circRes, campusRes, galleryRes] = await Promise.all([
    listFirestoreCollectionWithToken(token, 'news_posts', 40, adminAuth?.projectId),
    listFirestoreCollectionWithToken(token, 'circulars', 40, adminAuth?.projectId),
    listFirestoreCollectionWithToken(token, 'campus_updates', 40, adminAuth?.projectId),
    listFirestoreCollectionWithToken(token, 'school_gallery', 80, adminAuth?.projectId),
  ]);

  const news = newsRes.ok ? sortNewest(newsRes.docs) : sortNewest(cache.news);
  const circulars = circRes.ok ? sortNewest(circRes.docs) : sortNewest(cache.circulars);
  const campusPosts = campusRes.ok
    ? sortNewest(campusRes.docs)
    : sortNewest(cache.campusPosts);
  const gallery = galleryRes.ok ? sortNewest(galleryRes.docs) : sortNewest(cache.gallery);

  return NextResponse.json(
    {
      ok: true,
      news,
      circulars,
      campusPosts,
      gallery,
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
}

const ALLOWED_ROLES = new Set(['superadmin', 'app_admin']);

export async function POST(req: NextRequest) {
  const cookieToken = req.cookies.get('mcs_admin_session')?.value;
  const session = await verifySessionToken(cookieToken);
  if (!session || !ALLOWED_ROLES.has(session.role)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = String(body?.action || '');
    const cache = readCmsCache();
    const adminAuth = await getServiceAccountAccessToken();
    const nowIso = new Date().toISOString();
    let notificationSent = false;

    if (action === 'add_news' && body?.item?.id) {
      const item = {
        id: String(body.item.id),
        category: String(body.item.category || 'GENERAL').slice(0, 40),
        date: String(body.item.date || nowIso.slice(0, 10)),
        title: String(body.item.title || '').trim().slice(0, 180),
        summary: String(body.item.summary || '').trim().slice(0, 800),
        createdAt: String(body.item.createdAt || nowIso),
      };
      cache.news = [item, ...cache.news.filter((n) => n.id !== item.id)];
      if (adminAuth) {
        await setFirestoreDocWithToken(
          adminAuth.accessToken,
          'news_posts',
          item.id,
          item,
          adminAuth.projectId
        );
        const pushRes = await sendFcmTopicNotification({
          topic: 'students',
          title: `Notice Board: ${item.title}`,
          body: item.summary || 'New school notice published.',
          data: { type: 'notice', id: item.id },
        });
        notificationSent = pushRes.sent;
      }
    } else if (action === 'delete_news' && body?.id) {
      const id = String(body.id);
      cache.news = cache.news.filter((n) => n.id !== id);
      if (adminAuth) {
        await deleteFirestoreDocWithToken(
          adminAuth.accessToken,
          'news_posts',
          id,
          adminAuth.projectId
        );
      }
    } else if (action === 'add_circular' && body?.item?.id) {
      const item = {
        id: String(body.item.id),
        title: String(body.item.title || '').trim().slice(0, 220),
        date: String(body.item.date || nowIso.slice(0, 10)),
        isNew: Boolean(body.item.isNew ?? true),
        createdAt: String(body.item.createdAt || nowIso),
      };
      cache.circulars = [item, ...cache.circulars.filter((c) => c.id !== item.id)];
      if (adminAuth) {
        await setFirestoreDocWithToken(
          adminAuth.accessToken,
          'circulars',
          item.id,
          item,
          adminAuth.projectId
        );
        const pushRes = await sendFcmTopicNotification({
          topic: 'students',
          title: 'Official Circular Issued',
          body: item.title,
          data: { type: 'circular', id: item.id },
        });
        notificationSent = pushRes.sent;
      }
    } else if (action === 'delete_circular' && body?.id) {
      const id = String(body.id);
      cache.circulars = cache.circulars.filter((c) => c.id !== id);
      if (adminAuth) {
        await deleteFirestoreDocWithToken(
          adminAuth.accessToken,
          'circulars',
          id,
          adminAuth.projectId
        );
      }
    } else if (action === 'add_campus' && body?.item?.id) {
      const photos = Array.isArray(body.item.photos)
        ? body.item.photos.filter((p: unknown) => typeof p === 'string' && p.trim() !== '').slice(0, 6)
        : [];
      const item = {
        id: String(body.item.id),
        title: String(body.item.title || '').trim().slice(0, 180),
        category: String(body.item.category || 'Campus Life').trim().slice(0, 50),
        description: String(body.item.description || '').trim().slice(0, 1200),
        photos,
        date: String(body.item.date || nowIso.slice(0, 10)),
        createdAt: String(body.item.createdAt || nowIso),
      };
      cache.campusPosts = [item, ...cache.campusPosts.filter((p) => p.id !== item.id)];
      if (adminAuth) {
        const fsSaved = await setFirestoreDocWithToken(
          adminAuth.accessToken,
          'campus_updates',
          item.id,
          item,
          adminAuth.projectId
        );
        if (!fsSaved) {
          return NextResponse.json(
            { ok: false, error: 'Firestore rejected campus update (try smaller or fewer photos).' },
            { status: 500 }
          );
        }
        const pushRes = await sendFcmTopicNotification({
          topic: 'students',
          title: `School Campus: ${item.title}`,
          body: item.description || 'New update from Public School campus.',
          imageUrl: photos[0] && String(photos[0]).startsWith('http') ? String(photos[0]) : undefined,
          data: { type: 'campus', id: item.id },
        });
        notificationSent = pushRes.sent;
      }
      writeCmsCache(cache);
      return NextResponse.json({
        ok: true,
        notificationSent,
        photosSaved: item.photos.length,
        item,
      });
    } else if (action === 'delete_campus' && body?.id) {
      const id = String(body.id);
      cache.campusPosts = cache.campusPosts.filter((p) => p.id !== id);
      if (adminAuth) {
        await deleteFirestoreDocWithToken(
          adminAuth.accessToken,
          'campus_updates',
          id,
          adminAuth.projectId
        );
      }
    } else if (action === 'add_gallery' && body?.item?.id) {
      const image = String(body.item.image || '').trim();
      if (!image) {
        return NextResponse.json({ ok: false, error: 'Gallery image is required.' }, { status: 400 });
      }
      const item = {
        id: String(body.item.id),
        title: String(body.item.title || '').trim().slice(0, 180),
        category: String(body.item.category || 'campus').trim().slice(0, 40),
        image,
        caption: String(body.item.caption || '').trim().slice(0, 500),
        createdAt: String(body.item.createdAt || nowIso),
      };
      cache.gallery = [item, ...cache.gallery.filter((g) => g.id !== item.id)];
      if (adminAuth) {
        const fsSaved = await setFirestoreDocWithToken(
          adminAuth.accessToken,
          'school_gallery',
          item.id,
          item,
          adminAuth.projectId
        );
        if (!fsSaved) {
          return NextResponse.json(
            { ok: false, error: 'Firestore rejected gallery photo (try a compressed photo under 700 KB).' },
            { status: 500 }
          );
        }
      }
      writeCmsCache(cache);
      return NextResponse.json({ ok: true, item });
    } else if (action === 'delete_gallery' && body?.id) {
      const id = String(body.id);
      cache.gallery = cache.gallery.filter((g) => g.id !== id);
      if (adminAuth) {
        await deleteFirestoreDocWithToken(
          adminAuth.accessToken,
          'school_gallery',
          id,
          adminAuth.projectId
        );
      }
    } else if (action === 'send_custom_push') {
      const title = String(body?.title || '').trim().slice(0, 120);
      const message = String(body?.message || '').trim().slice(0, 220);
      const link = String(body?.link || '').trim().slice(0, 500);
      const imageUrl = String(body?.imageUrl || '').trim().slice(0, 800);

      if (!title || !message) {
        return NextResponse.json(
          { ok: false, error: 'Notification title and message are required.' },
          { status: 400 }
        );
      }

      const pushRes = await sendFcmTopicNotification({
        topic: 'students',
        title,
        body: message,
        imageUrl: imageUrl || undefined,
        data: {
          type: 'custom',
          title,
          body: message,
          ...(link ? { link } : {}),
          ...(imageUrl ? { imageUrl } : {}),
        },
      });
      if (!pushRes.sent) {
        return NextResponse.json(
          {
            ok: false,
            error: `Push notification failed (${pushRes.reason || 'FCM unavailable'}). Check Firebase Service Account configuration.`,
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true, notificationSent: true });
    } else {
      return NextResponse.json({ ok: false, error: 'Invalid CMS action.' }, { status: 400 });
    }

    writeCmsCache(cache);
    return NextResponse.json({ ok: true, notificationSent });
  } catch (err) {
    console.error('[api/cms/feed] POST error:', err);
    return NextResponse.json({ ok: false, error: 'Failed to update CMS feed.' }, { status: 500 });
  }
}
