const BASE = (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '');
const VISION_MODEL = process.env.NVIDIA_VISION_MODEL || 'nvidia/nemotron-nano-12b-v2-vl';
const REASONING_MODEL = process.env.NVIDIA_REASONING_MODEL || 'moonshotai/kimi-k3.1-pro';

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

async function callModel(model, messages, options = {}) {
  const response = await fetch(BASE + '/chat/completions', {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + process.env.NVIDIA_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json'
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.2,
      top_p: 0.95,
      max_tokens: options.maxTokens ?? 8192,
      stream: false,
      ...(options.reasoningEffort ? { reasoning_effort: options.reasoningEffort } : {})
    }),
    signal: AbortSignal.timeout(240000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload?.error?.message || payload?.message || ('NVIDIA NIM HTTP ' + response.status);
    throw new Error(model + ' failed: ' + detail);
  }
  const message = payload?.choices?.[0]?.message;
  const result = message?.content;
  if (!result) throw new Error(model + ' returned an empty answer.');
  return typeof result === 'string' ? result : JSON.stringify(result);
}

function parseJson(text) {
  const clean = String(text).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(clean); } catch (_) {}
  const first = clean.indexOf('{');
  const last = clean.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try { return JSON.parse(clean.slice(first, last + 1)); } catch (_) {}
  }
  throw new Error('Kimi response was not valid JSON.');
}

async function inspectVisuals(advertiser, ads) {
  const content = [];
  const mediaEvidence = [];
  for (let i = 0; i < ads.length; i++) {
    const ad = ads[i];
    content.push({
      type: 'text',
      text: 'AD ' + (i + 1) + ' context: ' + JSON.stringify({
        headline: ad.headline, primaryText: ad.primaryText, format: ad.format,
        platforms: ad.platforms, videoAvailable: Boolean(ad.videoUrl), imageAvailable: Boolean(ad.imageUrl)
      })
    });
    let attached = false;
    if (ad.videoUrl) {
      try {
        const video = await videoAsDataUrl(ad.videoUrl);
        if (video) {
          content.push({ type: 'video_url', video_url: { url: video } });
          mediaEvidence.push({ ad: i + 1, inspected: true, mediaType: 'video' });
          attached = true;
        }
      } catch (error) {
        mediaEvidence.push({ ad: i + 1, inspected: false, mediaType: 'video', note: error.message });
      }
    }
    if (!attached && ad.imageUrl) {
      content.push({ type: 'image_url', image_url: { url: ad.imageUrl } });
      mediaEvidence.push({ ad: i + 1, inspected: true, mediaType: 'image' });
      attached = true;
    }
    if (!attached && !ad.imageUrl && !ad.videoUrl) {
      mediaEvidence.push({ ad: i + 1, inspected: false, note: 'No accessible image or video URL was supplied.' });
    }
  }

  const instruction = [
    'You are the visual creative auditor for a commercial advertising studio.',
    'Inspect the actual attached ad images/videos. Do not infer unseen details from ad copy.',
    'Business: ' + advertiser.pageName + '. Market query: ' + advertiser.niche + ' in ' + advertiser.city + ', US.',
    'Return a concise but detailed structured visual-inspection report as JSON only.',
    'For each ad report: media_inspected, observed_product_and_scene, first_frame_or_opening_hook, composition_and_framing, lighting_and_color, product_visibility_and_demonstration, motion_and_editing (video only), text_legibility_and_on-screen-copy, brand_consistency, storytelling, visual_strengths, specific_visual_weaknesses, cinematic_improvement_opportunities.',
    'Use only visible evidence. If a property cannot be seen, write unknown. Do not call a visual weak merely because it is simple or static. Do not invent product features, audience response, performance, spend, or results.',
    'Include an overall_visual_summary and a visual_confidence score from 0 to 100.',
    'Media availability notes: ' + JSON.stringify(mediaEvidence)
  ].join('\n');
  content.unshift({ type: 'text', text: instruction });
  const raw = await callModel(VISION_MODEL, [{ role: 'user', content }], { maxTokens: 6000 });
  return { report: raw, mediaEvidence };
}

async function judgeAndScore(advertiser, ads, visualInspection) {
  const adData = ads.map((ad, i) => ({
    ad_number: i + 1,
    primary_text: ad.primaryText,
    headline: ad.headline,
    description: ad.description,
    cta: ad.cta,
    destination_url: ad.destinationUrl,
    format: ad.format,
    platforms: ad.platforms,
    start_date: ad.startDate,
    ad_library_url: ad.adLibraryUrl,
    video_available: Boolean(ad.videoUrl),
    image_available: Boolean(ad.imageUrl)
  }));

  const prompt = [
    'You are Kimi K3.1 Pro acting as a rigorous senior commercial advertising strategist and final evaluator.',
    'Your job is to decide whether this advertiser has an evidence-backed opportunity for a specialist cinematic AI ad studio.',
    'Business: ' + advertiser.pageName + '. User search market: ' + advertiser.city + ', United States. Niche: ' + advertiser.niche + '.',
    'You receive two evidence sets: (1) the original ad text and metadata below; (2) a separate visual-inspection report produced by a vision model after inspecting available creative media.',
    'Use BOTH evidence sets. Treat the visual report as observations, not unquestionable truth. Never claim you personally saw media that the visual report says was unavailable.',
    'Score CREATIVE IMPROVEMENT OPPORTUNITY, not business failure, ad performance, or likelihood to buy.',
    'Score dimensions 0-100 where 0 means no obvious improvement need and 100 means severe, clearly evidenced weakness or strong opportunity for cinematic improvement.',
    'Weights: product_service_clarity 15, visual_execution 15, opening_hook 15, storytelling_sequence 10, copy_message_quality 10, offer_and_cta 10, brand_distinctiveness 10, cinematic_video_opportunity 15.',
    'Do not treat missing data as weakness. If evidence is insufficient, return null for that dimension. A static image can be effective; do not automatically penalize static format.',
    'Consider concrete opportunities: weak product demonstration, generic visual treatment, unclear first-frame hook, absent narrative, vague copy, weak CTA, indistinct brand identity, or a specific benefit that could be communicated better through cinematic storytelling.',
    'Never infer spend, impressions, reach, ROAS, conversions, sales, targeting, or customer sentiment.',
    'Return JSON only with dimension_scores (all eight keys, number 0-100 or null), dimension_reasons (same keys), ad_level_findings (array), overall_summary, best_improvement_opportunity, recommended_cinematic_concept, missing_evidence (array), confidence (0-100).',
    'ORIGINAL AD DATA: ' + JSON.stringify(adData),
    'VISION MODEL REPORT: ' + visualInspection.report,
    'VISION MEDIA EVIDENCE: ' + JSON.stringify(visualInspection.mediaEvidence)
  ].join('\n\n');

  const raw = await callModel(REASONING_MODEL, [{ role: 'user', content: prompt }], {
    maxTokens: 10000,
    reasoningEffort: process.env.KIMI_REASONING_EFFORT || 'high'
  });
  return parseJson(raw);
}

export async function analyzeAds(advertiser, ads) {
  if (!process.env.NVIDIA_API_KEY) throw new Error('NVIDIA_API_KEY is not configured.');
  const visualInspection = await inspectVisuals(advertiser, ads);
  const finalJudgment = await judgeAndScore(advertiser, ads, visualInspection);
  return {
    ...finalJudgment,
    visualInspection: visualInspection.report,
    mediaEvidence: visualInspection.mediaEvidence,
    participatingModels: { vision: VISION_MODEL, reasoning: REASONING_MODEL }
  };
}

export const activeModels = { vision: VISION_MODEL, reasoning: REASONING_MODEL };
