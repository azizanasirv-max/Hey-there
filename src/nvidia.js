const BASE = (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/$/, '');
const VL_MODEL = process.env.NVIDIA_VL_MODEL || 'nvidia/nemotron-3.5-super-vl-120b-a12b';
const REASONING_MODEL = process.env.NVIDIA_REASONING_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b';

async function completion(model, messages, maxTokens = 4096) {
  const response = await fetch(BASE + '/chat/completions', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + process.env.NVIDIA_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ model, messages, temperature: 0.2, top_p: 0.9, max_tokens: maxTokens, stream: false }),
    signal: AbortSignal.timeout(120000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((payload.error && payload.error.message) || payload.message || ('NVIDIA API returned HTTP ' + response.status));
  const content = payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
  if (!content) throw new Error('NVIDIA returned an empty completion.');
  return typeof content === 'string' ? content : JSON.stringify(content);
}

export async function inspectCreative(ad, advertiserName) {
  const text = [
    'Analyze this real commercial advertisement as a creative strategist.',
    'Advertiser: ' + advertiserName,
    'Primary text: ' + (ad.body || '(not supplied)'),
    'Headline: ' + (ad.title || '(not supplied)'),
    'CTA: ' + (ad.cta || '(not supplied)'),
    'Destination URL: ' + (ad.link || '(not supplied)'),
    'Identify observable strengths and weaknesses only. Do not infer spend, sales, ROAS, conversion rate, audience targeting, or business performance.',
    'Return concise JSON with keys: product_presentation, visual_quality, hook_strength, storytelling, copy_effectiveness, cinematic_opportunity, observations, evidence, missing_data. Each criterion should be a short evidence-based observation, not a numeric score.'
  ].join('\n');
  const content = [{ type: 'text', text }];
  if (ad.imageUrl) content.push({ type: 'image_url', image_url: { url: ad.imageUrl } });
  // Video analysis is only attempted if the selected NVIDIA model accepts video_url content.
  if (!ad.imageUrl && ad.videoUrl) content.push({ type: 'video_url', video_url: { url: ad.videoUrl } });
  return completion(VL_MODEL, [{ role: 'user', content }], 4096);
}

export async function scoreCreative(advertiser, creativeObservations) {
  const prompt = [
    'You are a strict commercial advertising creative auditor. Score opportunity for a specialist cinematic AI-ad production service.',
    'Higher scores mean stronger observable creative weaknesses and a better creative-service opportunity. This is NOT a prediction of sales failure or ad profitability.',
    'Score each dimension 0-100: 0 means ad is already strong and has little creative improvement opportunity; 100 means clear substantial weakness.',
    'Weights: product_presentation 20%, visual_quality 20%, hook_strength 15%, storytelling 15%, copy_effectiveness 15%, cinematic_video_opportunity 15%.',
    'Use only evidence supplied. If evidence is missing, use null and explain; do not invent a weakness.',
    'Return valid JSON only with: opportunity_score (0-100), dimension_scores (six numeric 0-100 scores or null), weighted_score, confidence (0-100), evidence (array), recommended_creative_direction (one concise idea), limitations (array).',
    'Opportunity score is the weighted mean of available dimensions, re-normalized across available weights. Round to one decimal.',
    'Advertiser: ' + advertiser.pageName,
    'Creative observations: ' + JSON.stringify(creativeObservations)
  ].join('\n\n');
  return completion(REASONING_MODEL, [{ role: 'user', content: prompt }], 4096);
}

export const modelNames = { vision: VL_MODEL, reasoning: REASONING_MODEL };