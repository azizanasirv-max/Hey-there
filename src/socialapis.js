const BASE = 'https://api.socialapis.io';

function firstValue(object, keys) {
  for (const key of keys) {
    const value = object && object[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return null;
}

function findArrayDeep(value, depth = 0) {
  if (!value || depth > 5) return [];
  if (Array.isArray(value)) return value.some(x => x && typeof x === 'object') ? value : [];
  if (typeof value !== 'object') return [];
  for (const key of ['ads', 'results', 'items', 'data', 'ad_library']) {
    const found = value[key];
    if (Array.isArray(found)) return found;
    if (found && typeof found === 'object') {
      const nested = findArrayDeep(found, depth + 1);
      if (nested.length) return nested;
    }
  }
  for (const part of Object.values(value)) {
    if (part && typeof part === 'object') {
      const nested = findArrayDeep(part, depth + 1);
      if (nested.length) return nested;
    }
  }
  return [];
}

function normalizeAd(ad) {
  const snapshot = ad.snapshot || ad.creative || ad.ad_creative || ad.ad_snapshot || {};
  const cards = Array.isArray(snapshot.cards) ? snapshot.cards : [];
  const imageUrl = firstValue(ad, ['image_url', 'imageUrl', 'thumbnail_url', 'thumbnailUrl', 'image']) ||
    firstValue(snapshot, ['image_url', 'imageUrl', 'thumbnail_url', 'thumbnailUrl', 'image']) ||
    firstValue(cards[0], ['image_url', 'imageUrl', 'resized_image_url', 'image']);
  const videoUrl = firstValue(ad, ['video_url', 'videoUrl', 'video']) ||
    firstValue(snapshot, ['video_url', 'videoUrl', 'video']) ||
    firstValue(cards[0], ['video_url', 'videoUrl']);
  const pageId = firstValue(ad, ['page_id', 'pageId', 'advertiser_page_id', 'actor_id']) || firstValue(snapshot, ['page_id', 'pageId']);
  const pageName = firstValue(ad, ['page_name', 'pageName', 'advertiser_name', 'actor_name', 'page_title']) ||
    firstValue(snapshot, ['page_name', 'pageName', 'page_title']);
  const body = firstValue(ad, ['ad_creative_bodies', 'body', 'ad_text', 'text', 'primary_text', 'message']) ||
    firstValue(snapshot, ['body', 'text', 'message', 'caption']) || firstValue(cards[0], ['body', 'text', 'title']);
  const title = firstValue(ad, ['title', 'ad_creative_link_titles', 'headline']) ||
    firstValue(snapshot, ['title', 'headline', 'link_title']) || firstValue(cards[0], ['title', 'link_title']);
  const cta = firstValue(ad, ['cta_text', 'call_to_action', 'cta']) ||
    firstValue(snapshot, ['cta_text', 'call_to_action', 'cta']) || firstValue(cards[0], ['cta_text', 'call_to_action']);
  const link = firstValue(ad, ['link_url', 'destination_url', 'website_url', 'url']) ||
    firstValue(snapshot, ['link_url', 'link', 'website_url']) || firstValue(cards[0], ['link_url', 'link']);
  const archiveId = firstValue(ad, ['ad_archive_id', 'archive_id', 'id', 'ad_id']);
  return {
    archiveId: archiveId ? String(archiveId) : '',
    pageId: pageId ? String(pageId) : '',
    pageName: pageName ? String(pageName) : '',
    body: Array.isArray(body) ? body.join('\n') : String(body || ''),
    title: Array.isArray(title) ? title.join('\n') : String(title || ''),
    cta: typeof cta === 'object' ? JSON.stringify(cta) : String(cta || ''),
    link: String(link || ''),
    imageUrl: typeof imageUrl === 'string' ? imageUrl : '',
    videoUrl: typeof videoUrl === 'string' ? videoUrl : '',
    raw: ad
  };
}

export async function searchAds(params) {
  const url = new URL('/facebook/ads/search', BASE);
  const body = {
    query: params.query,
    country: params.country || 'US',
    activeStatus: params.activeStatus || 'Active',
    sort_data: params.sort_data || 'recent'
  };
  if (params.ad_page_id) body.ad_page_id = params.ad_page_id;
  if (params.end_cursor) body.end_cursor = params.end_cursor;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'x-api-token': process.env.SOCIALAPIS_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000)
  });
  const text = await response.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { message: text }; }
  if (!response.ok) {
    const error = new Error(json.message || json.error || ('SocialAPIs returned HTTP ' + response.status));
    error.status = response.status;
    throw error;
  }
  const rows = findArrayDeep(json);
  const ads = rows.map(normalizeAd).filter(ad => ad.archiveId || ad.pageId || ad.pageName);
  const pageInfo = (json.data && (json.data.page_info || json.data.paging)) || json.page_info || json.paging || {};
  const nextCursor = firstValue(pageInfo, ['end_cursor', 'next_cursor']) || firstValue(json, ['end_cursor', 'next_cursor']);
  return { ads, nextCursor: nextCursor ? String(nextCursor) : null, raw: json };
}