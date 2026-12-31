import { NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const IMAGEKIT_UPLOAD_URL = 'https://upload.imagekit.io/api/v1/files/upload';

function isPlaceholder(val) {
  if (!val) return true;
  const trimmed = String(val).trim();
  if (!trimmed) return true;
  if (/^\*+$/.test(trimmed)) return true;
  if (
    trimmed.includes('YOUR_IMAGEKIT_PRIVATE_KEY') ||
    trimmed.includes('YOUR_IMAGEKIT_PUBLIC_KEY') ||
    trimmed.includes('YOUR_IMAGEKIT_ID')
  ) {
    return true;
  }
  return false;
}

function normalizeFolder(folder, fallback = '/shop-products') {
  const cleaned = String(folder || '')
    .trim()
    .replace(/[^a-zA-Z0-9/_-]/g, '');
  if (!cleaned) return fallback;
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

function getSafeFileName(rawName, fallbackExt = 'jpg') {
  const base = String(rawName || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (base && base.includes('.')) return base;
  return `product-${Date.now()}.${fallbackExt}`;
}

function getImageKitConfig() {
  const publicKey = (process.env.IMAGEKIT_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || '').trim();
  const urlEndpoint = (process.env.IMAGEKIT_URL_ENDPOINT || '').trim();
  const folder = normalizeFolder(process.env.IMAGEKIT_FOLDER, '/shop-products');

  // Server-side upload requires privateKey (publicKey & urlEndpoint optional for upload but recommended)
  const configured = Boolean(!isPlaceholder(privateKey));
  return {
    publicKey,
    privateKey,
    urlEndpoint: isPlaceholder(urlEndpoint) ? '' : urlEndpoint,
    folder,
    configured,
  };
}

// Health/status endpoint for admin UI (never exposes privateKey)
export async function GET() {
  if (!getSessionUserId()) {
    return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  }
  const { configured, urlEndpoint } = getImageKitConfig();
  return NextResponse.json({
    configured,
    urlEndpoint: urlEndpoint || null,
    provider: 'imagekit',
  });
}

export async function POST(req) {
  if (!getSessionUserId()) {
    return NextResponse.json({ error: 'অনুমতি নেই' }, { status: 401 });
  }

  const { privateKey, folder: defaultFolder, configured } = getImageKitConfig();

  if (!configured) {
    return NextResponse.json(
      {
        error:
          'ImageKit Private Key সেট করা হয়নি! `.env.local` ফাইলে আপনার আসল IMAGEKIT_PRIVATE_KEY বসিয়ে সার্ভার রিস্টার্ট করুন।',
        code: 'IMAGEKIT_NOT_CONFIGURED',
      },
      { status: 503 }
    );
  }

  try {
    const contentType = req.headers.get('content-type') || '';
    let filePayload = null;
    let fileName = `product-${Date.now()}.jpg`;
    let folder = defaultFolder;

    if (contentType.includes('multipart/form-data')) {
      const incoming = await req.formData();
      const file = incoming.get('file');
      const customFolder = incoming.get('folder');
      if (customFolder && typeof customFolder === 'string') {
        folder = normalizeFolder(customFolder, defaultFolder);
      }

      if (!file || typeof file === 'string') {
        return NextResponse.json({ error: 'ছবি ফাইল নির্বাচন করুন' }, { status: 400 });
      }

      if (file.type && !file.type.startsWith('image/')) {
        return NextResponse.json(
          { error: 'শুধুমাত্র ইমেজ ফাইল (JPG, PNG, WEBP) আপলোড করা যাবে' },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json({ error: 'ছবির সাইজ ৫ MB এর কম হতে হবে' }, { status: 400 });
      }

      const ext = file.type ? file.type.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg' : 'jpg';
      fileName = getSafeFileName(file.name, ext);
      filePayload = file;
    } else {
      const body = await req.json();
      const { image, fileName: customName, folder: customFolder } = body || {};
      if (customFolder && typeof customFolder === 'string') {
        folder = normalizeFolder(customFolder, defaultFolder);
      }

      if (!image || typeof image !== 'string') {
        return NextResponse.json({ error: 'ছবি প্রয়োজন' }, { status: 400 });
      }

      if (image.length > MAX_FILE_SIZE * 1.4) {
        return NextResponse.json({ error: 'ছবির সাইজ ৫ MB এর কম হতে হবে' }, { status: 400 });
      }

      fileName = getSafeFileName(customName, 'jpg');
      filePayload = image;
    }

    const uploadForm = new FormData();
    uploadForm.append('file', filePayload);
    uploadForm.append('fileName', fileName);
    uploadForm.append('folder', folder);
    uploadForm.append('useUniqueFileName', 'true');

    const authHeader = 'Basic ' + Buffer.from(`${privateKey}:`).toString('base64');

    const res = await fetch(IMAGEKIT_UPLOAD_URL, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
      },
      body: uploadForm,
    });

    const data = await res.json();

    if (!res.ok || !data.url) {
      return NextResponse.json(
        {
          error: `ImageKit আপলোড ব্যর্থ: ${data.message || data.error?.message || 'অজানা ত্রুটি'}`,
        },
        { status: res.status >= 400 ? res.status : 502 }
      );
    }

    return NextResponse.json({
      url: data.url,
      thumbnailUrl: data.thumbnailUrl || data.url,
      fileId: data.fileId,
      name: data.name,
      width: data.width,
      height: data.height,
      provider: 'imagekit',
    });
  } catch (err) {
    return NextResponse.json(
      { error: 'ImageKit-এ আপলোড করতে সমস্যা হয়েছে: ' + (err?.message || 'Unknown error') },
      { status: 500 }
    );
  }
}
