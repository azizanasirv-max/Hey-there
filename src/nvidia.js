const BASE = (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '');
const MODEL = process.env.NVIDIA_VL_MODEL || 'nvidia/nemotron-3.5-super-vl-120b-a12b';

async function videoAsDataUrl(url) {
  if (!url || !/^https:\/\//i.test(url)) return null;
  const response = await fetch(url, { signal: AbortSignal.timeout(25000), redirect: 'follow' });
  if (!response.ok) throw new Error('Could not fetch ad video (HTTP ' + response.status + ').');
  const type = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
  if (!type.startsWith('video/')) throw new Error('The supplied creative URL is not a video content type.');
  const declaredSize = Number(response.headers.get('content-length') || 0);
  if (declaredSize > 22 * 1024 * 1024) throw new Error('Video exceeds the 22 MB analysis limit.');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 22 * 1024 * 1024) throw new Error('Video exceeds the 22 MB analysis limit.');
  return 'data:' + (type === 'video/quicktime' ? 'video/mp4' : type) + ';base64,' + bytes.toString('base64');
}
async function callModel(messages) {
  const response = await fetch(BASE + '/chat/completions', {
    method: 'POST', headers: { authorization: 'Bearer ' + process.env.NVIDIA_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ model: MODEL, messages, temperature: 0.2, top_p: 0.95, max_tokens: 8192, stream: false, chat_template_kwargs: { enable_thinking: false } }),
    signal: AbortSignal.timeout(180000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((payload && payload.error && payload.error.message) || (payload && payload.message) || ('NVIDIA NIM HTTP ' + response.status));
  const message = payload && payload.choices && payload.choices[0] && payload.choices[0].message;
  const result = message && message.content;
  if (!result) throw new Error('NVIDIA returned an empty answer. Check model availability and API access.');
  return typeof result === 'string' ? result : JSON.stringify(result);
}
function parseJson(text) {
  const clean = String(text).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(clean); } catch (_) {}
  const first = clean.indexOf('{'); const last = clean.lastIndexOf('}');
  if (first >= 0 && last > first) { try { return JSON.parse(clean.slice(first, last + 1)); } catch (_) {} }
  throw new Error('NVIDIA response was not valid JSON.');
}
export async function analyzeAds(advertiser, ads) {
  const content = [];
  const adSummaries = [];
  for (let i = 0; i < ads.length; i++) {
    const ad = ads[i];
    adSummaries.push({ ad_number: i + 1, primary_text: ad.primaryText, headline: ad.headline, description: ad.description, cta: ad.cta, destination_url: ad.destinationUrl, format: ad.format, platforms: ad.platforms, video_available: Boolean(ad.videoUrl), image_available: Boolean(ad.imageUrl) });
    content.push({ type: 'text', text: 'ADVERTISEMENT ' + (i + 1) + ' METADATA:\n' + JSON.stringify(adSummaries[i]) });
    if (ad.videoUrl) {
      try {
        const videoData = await videoAsDataUrl(ad.videoUrl);
        if (videoData) content.push({ type: 'video_url', video_url: { url: videoData } });
        else if (ad.imageUrl) content.push({ type: 'image_url', image_url: { url: ad.imageUrl } });
      } catch (error) { ad.videoAnalysisNote = error.message; if (ad.imageUrl) content.push({ type: 'image_url', image_url: { url: ad.imageUrl } }); }
    } else if (ad.imageUrl) content.push({ type: 'image_url', image_url: { url: ad.imageUrl } });
  }
  const prompt = [
    'You are a rigorous senior commercial advertising creative auditor assessing opportunity for a specialist cinematic AI advertising studio.',
    'Business: ' + advertiser.pageName,
    'User-entered city: ' + advertiser.city + ', United States. Niche: ' + advertiser.niche + '.',
    'Analyze only the actual visible or supplied creative and copy. Score CREATIVE IMPROVEMENT OPPORTUNITY, not business failure or campaign profitability.',
    'Score each dimension 0 to 100: 0 = no obvious creative improvement needed; 100 = severe, clearly evidenced creative weakness or major fit for cinematic improvement.',
    'Dimensions and weights: product_service_clarity 15, visual_execution 15, opening_hook 15, storytelling_sequence 10, copy_message_quality 10, offer_and_cta 10, brand_distinctiveness 10, cinematic_video_opportunity 15.',
    'Missing media, unavailable links, unknown business details, or unsupported inference are NOT weaknesses. Mark score null and explain missing evidence. Never invent facts.',
    'A static image may be appropriate; do not automatically penalize static format. Assess actual quality and whether a moving story could materially improve explanation or product desire.',
    'Look for concrete issues: unclear product demonstration, generic visuals, weak first-frame message, absent story, vague copy, weak CTA, indistinct brand presentation, or a clear cinematic storytelling opportunity.',
    'Never infer ad spend, impressions, ROAS, conversions, sales, audience targeting, or customer sentiment.',
    'Return JSON only with dimension_scores (all eight named dimensions, numeric 0-100 or null), dimension_reasons (same keys), ad_level_findings (array), overall_summary, best_improvement_opportunity, recommended_cinematic_concept, missing_evidence (array), confidence (0-100).',
    'Ad metadata: ' + JSON.stringify(adSummaries)
  ].join('\n\n');
  content.unshift({ type: 'text', text: prompt });
  return parseJson(await callModel([{ role: 'user', content }]));
}
export const activeModel = MODEL;
