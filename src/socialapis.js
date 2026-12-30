const BASE = 'https://api.socialapis.io';

function first(obj, keys) {
  for (const key of keys) { const value = obj && obj[key]; if (value !== undefined && value !== null && value !== '') return value; }
  return null;
}
function textValue(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join('\n');
  if (value && typeof value === 'object') return String(value.text || value.body || value.value || '');
  return value == null ? '' : String(value);
}
function extractGroupedAds(payload) {
  const groups = payload && payload.data && payload.data.ads;
  if (Array.isArray(groups)) return groups.flatMap(group => Array.isArray(group) ? group.slice(0, 1) : (group && typeof group === 'object' ? [group] : []));
  const rows = payload && (payload.ads || payload.results || payload.data);
  if (Array.isArray(rows)) return rows.flatMap(group => Array.isArray(group) ? group.slice(0, 1) : [group]);
  return [];
}
export function normalizeAd(ad) {
  const snapshot = ad.snapshot || ad.creative || {};
  const cards = Array.isArray(snapshot.cards) ? snapshot.cards : [];
  const card = cards[0] || {};
  const body = textValue(first(snapshot, ['body', 'text'])) || textValue(first(card, ['body', 'text']));
  const titleRaw = textValue(first(snapshot, ['title', 'headline']));
  const cardTitle = textValue(first(card, ['title', 'link_title']));
  const title = (!titleRaw || /\{\{.*?\}\}/.test(titleRaw)) ? cardTitle : titleRaw;
  const snapshotBody = (!body || /\{\{.*?\}\}/.test(body)) ? textValue(first(card, ['body', 'text'])) : body;
  const pageId = first(ad, ['page_id', 'pageId', 'advertiser_page_id', 'actor_id']);
  const pageName = first(ad, ['page_name', 'pageName', 'advertiser_name', 'actor_name']);
  const archiveId = first(ad, ['ad_archive_id', 'archive_id', 'id', 'ad_id']);
  const videoUrl = first(ad, ['video_url', 'video_hd_url', 'video_sd_url']) || first(snapshot, ['video_url', 'video_hd_url', 'video_sd_url']) || first(card, ['video_url', 'video_hd_url', 'video_sd_url']);
  const imageUrl = first(ad, ['image_url', 'thumbnail_url', 'image']) || first(snapshot, ['image_url', 'thumbnail_url', 'resized_image_url']) || first(card, ['image_url', 'resized_image_url', 'original_image_url', 'image']);
  const link = first(snapshot, ['link_url', 'link']) || first(card, ['link_url', 'link']) || first(ad, ['link_url', 'destination_url', 'website_url']);
  const start = first(ad, ['start_date', 'ad_delivery_start_time', 'start_time']);
  const stop = first(ad, ['end_date', 'ad_delivery_stop_time', 'stop_time']);
  return {
    archiveId: archiveId ? String(archiveId) : '', pageId: pageId ? String(pageId) : '', pageName: pageName || '',
    primaryText: snapshotBody, headline: title, description: textValue(first(snapshot, ['description'])) || textValue(first(card, ['description'])),
    cta: textValue(first(snapshot, ['cta_text', 'call_to_action'])) || textValue(first(card, ['cta_text', 'call_to_action'])),
    destinationUrl: link || '', adLibraryUrl: archiveId ? 'https://www.facebook.com/ads/library/?id=' + encodeURIComponent(String(archiveId)) : '',
    videoUrl: typeof videoUrl === 'string' ? videoUrl : '', imageUrl: typeof imageUrl === 'string' ? imageUrl : '',
    startDate: typeof start === 'number' ? new Date(start * 1000).toISOString() : (start || ''),
    stopDate: typeof stop === 'number' ? new Date(stop * 1000).toISOString() : (stop || ''),
    isActive: ad.is_active !== false, platforms: Array.isArray(ad.publisher_platform) ? ad.publisher_platform : [], format: snapshot.display_format || '', raw: ad
  };
}
export async function searchAds({ query, country = 'US', activeStatus = 'Active', cursor = null }) {
  const response = await fetch(BASE + '/facebook/ads/search', {
    method: 'POST', headers: { 'x-api-token': process.env.SOCIALAPIS_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ query, country, activeStatus, sort_data: 'recent', ...(cursor ? { end_cursor: cursor } : {}) }),
    signal: AbortSignal.timeout(45000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error((payload && payload.message) || (payload && payload.error) || ('SocialAPIs HTTP ' + response.status)); error.status = response.status; error.requestId = response.headers.get('x-request-id') || (payload && payload.request_id) || ''; throw error; }
  const ads = extractGroupedAds(payload).map(normalizeAd).filter(ad => ad.archiveId || ad.pageId);
  const pageInfo = payload && payload.data && payload.data.page_info ? payload.data.page_info : {};
  return { ads, nextCursor: pageInfo.end_cursor || null, hasNextPage: Boolean(pageInfo.has_next_page), requestId: payload.request_id || response.headers.get('x-request-id') || '', creditsDeducted: response.headers.get('x-socialapis-credits-deducted') || '' };
}
