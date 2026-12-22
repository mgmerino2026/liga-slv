// Client-side image compression (WebP with JPEG fallback) + lightweight proof cache
// Designed to minimize Supabase egress & Postgres storage while keeping FC scoreboards crisp and readable.

const PROOF_CACHE_PREFIX = 'liga_slv_proof_cache_v1:';
const PROOF_CACHE_INDEX_KEY = 'liga_slv_proof_cache_index_v1';
const MAX_CACHED_PROOFS = 18;
const MAX_SINGLE_CACHED_CHARS = 320_000; // ~240 KB binary cap per cached item in sessionStorage

const memoryProofCache = new Map();

let cachedWebpSupport = null;

function supportsCanvasWebp() {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  if (typeof document === 'undefined') {
    cachedWebpSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    cachedWebpSupport = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

/**
 * Estimate raw byte size of a string / data URL for reporting savings.
 */
export function estimateStringBytes(str) {
  if (!str || typeof str !== 'string') return 0;
  return str.length;
}

export function formatByteSize(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

function encodeCanvas(canvas, quality) {
  const mime = supportsCanvasWebp() ? 'image/webp' : 'image/jpeg';
  const encoded = canvas.toDataURL(mime, quality);
  if (mime === 'image/webp' && !encoded.startsWith('data:image/webp')) {
    return canvas.toDataURL('image/jpeg', quality);
  }
  return encoded;
}

/**
 * Compress a match screenshot proof image before storing in Supabase.
 * Targets max 1080px on the longest side and ~55–120 KB so FC 27 scores & gamertags remain crisp
 * while cutting egress bandwidth by 5x–20x compared to raw screenshots.
 */
export async function compressProofImageDataUrl(
  rawDataUrl,
  {
    maxDim = 1080,
    initialQuality = 0.66,
    targetMaxChars = 165_000, // ~120 KB binary (~165 KB base64)
    minSkipChars = 75_000, // Already tiny (< ~55 KB binary) -> leave untouched
  } = {}
) {
  if (!rawDataUrl || typeof rawDataUrl !== 'string' || !rawDataUrl.startsWith('data:image/')) {
    return rawDataUrl;
  }
  if (rawDataUrl.length <= minSkipChars) {
    return rawDataUrl;
  }

  try {
    const img = await loadImage(rawDataUrl);
    const origW = img.naturalWidth || img.width || 1;
    const origH = img.naturalHeight || img.height || 1;

    const renderAt = (limitDim, quality) => {
      const scale = Math.min(1, limitDim / Math.max(origW, origH));
      const w = Math.max(1, Math.round(origW * scale));
      const h = Math.max(1, Math.round(origH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return encodeCanvas(canvas, quality);
    };

    let best = renderAt(maxDim, initialQuality);
    if (!best) return rawDataUrl;

    // Second pass if still above target budget (e.g., busy high-detail camera photo of a TV)
    if (best.length > targetMaxChars) {
      const tighter = renderAt(Math.min(maxDim, 960), 0.54);
      if (tighter && tighter.length < best.length) {
        best = tighter;
      }
    }

    // Final safety pass for very noisy 4K photos
    if (best.length > targetMaxChars * 1.45) {
      const ultraTight = renderAt(840, 0.48);
      if (ultraTight && ultraTight.length < best.length) {
        best = ultraTight;
      }
    }

    return best.length < rawDataUrl.length ? best : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

/**
 * Compress a player avatar photo before storing in members.avatar_url.
 * Avatars render at 28px–96px, so 240x240 WebP/JPEG (~8–18 KB) looks razor sharp on Retina screens
 * while eliminating multi-megabyte initial page load egress.
 */
export async function compressAvatarDataUrl(
  rawDataUrl,
  {
    maxDim = 240,
    quality = 0.72,
    minSkipChars = 22_000, // Already tiny (< ~16 KB)
  } = {}
) {
  if (!rawDataUrl || typeof rawDataUrl !== 'string' || !rawDataUrl.startsWith('data:image/')) {
    return rawDataUrl;
  }
  if (rawDataUrl.length <= minSkipChars) {
    return rawDataUrl;
  }

  try {
    const img = await loadImage(rawDataUrl);
    const origW = img.naturalWidth || img.width || 1;
    const origH = img.naturalHeight || img.height || 1;

    // Center-crop to square for clean circular avatars + smaller pixel count
    const cropSize = Math.min(origW, origH);
    const sx = Math.floor((origW - cropSize) / 2);
    const sy = Math.floor((origH - cropSize) / 2);
    const outSize = Math.min(maxDim, cropSize);

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, outSize);
    canvas.height = Math.max(1, outSize);
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, canvas.width, canvas.height);

    let best = encodeCanvas(canvas, quality);
    if (best.length > 36_000) {
      const smaller = encodeCanvas(canvas, 0.56);
      if (smaller.length < best.length) best = smaller;
    }

    return best.length < rawDataUrl.length ? best : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

/**
 * Browser-side cache for on-demand match proofs so re-opening or refreshing during a session
 * serves the proof locally with 0 bytes of Supabase egress.
 */
export function getCachedMatchProof(matchId) {
  const id = String(matchId || '').trim();
  if (!id) return null;
  if (memoryProofCache.has(id)) {
    return memoryProofCache.get(id);
  }
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const stored = window.sessionStorage.getItem(`${PROOF_CACHE_PREFIX}${id}`);
    if (stored !== null) {
      memoryProofCache.set(id, stored);
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function setCachedMatchProof(matchId, proofUrl) {
  const id = String(matchId || '').trim();
  if (!id) return;
  const val = String(proofUrl || '');
  memoryProofCache.set(id, val);

  if (typeof window === 'undefined' || !window.sessionStorage) return;
  if (val.length > MAX_SINGLE_CACHED_CHARS) return;

  try {
    const rawIdx = window.sessionStorage.getItem(PROOF_CACHE_INDEX_KEY);
    let idx = rawIdx ? JSON.parse(rawIdx) : [];
    if (!Array.isArray(idx)) idx = [];
    idx = idx.filter((item) => item !== id);
    idx.push(id);

    while (idx.length > MAX_CACHED_PROOFS) {
      const evicted = idx.shift();
      if (evicted) {
        window.sessionStorage.removeItem(`${PROOF_CACHE_PREFIX}${evicted}`);
      }
    }

    window.sessionStorage.setItem(`${PROOF_CACHE_PREFIX}${id}`, val);
    window.sessionStorage.setItem(PROOF_CACHE_INDEX_KEY, JSON.stringify(idx));
  } catch {
    // If sessionStorage is full, prune older entries silently and keep memory cache working
    try {
      const rawIdx = window.sessionStorage.getItem(PROOF_CACHE_INDEX_KEY);
      const idx = rawIdx ? JSON.parse(rawIdx) : [];
      if (Array.isArray(idx)) {
        idx.slice(0, Math.ceil(idx.length / 2)).forEach((oldId) => {
          window.sessionStorage.removeItem(`${PROOF_CACHE_PREFIX}${oldId}`);
        });
        window.sessionStorage.setItem(
          PROOF_CACHE_INDEX_KEY,
          JSON.stringify(idx.slice(Math.ceil(idx.length / 2)))
        );
      }
    } catch {
      // Ignore
    }
  }
}

export function invalidateCachedMatchProof(matchId) {
  const id = String(matchId || '').trim();
  if (!id) return;
  memoryProofCache.delete(id);
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(`${PROOF_CACHE_PREFIX}${id}`);
  } catch {
    // Ignore
  }
}
