import { inspectCreative, scoreCreative, modelNames } from './nvidia.js';

function parseJson(text) {
  const cleaned = String(text).replace(/^\s*```(?:json)?/i, '').replace(/```\\s*$/, '').trim();
  try { return JSON.parse(cleaned); } catch {}
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch {}
  }
  throw new Error('The AI response was not valid JSON.');
}

export async function analyzeAdvertiser(advertiser) {
  const ads = Array.isArray(advertiser.ads) ? advertiser.ads.slice(0, Number(process.env.MAX_ADS_PER_ADVERTISER) || 3) : [];
  if (!ads.length) throw new Error('No ad creatives were returned for this advertiser.');
  const observations = [];
  for (const ad of ads) {
    const raw = await inspectCreative(ad, advertiser.pageName || 'Unknown advertiser');
    observations.push({
      archiveId: ad.archiveId,
      adText: ad.body,
      headline: ad.title,
      cta: ad.cta,
      landingPage: ad.link,
      mediaType: ad.videoUrl ? 'video' : ad.imageUrl ? 'image' : 'no media URL',
      visualAnalysis: raw
    });
  }
  const score = parseJson(await scoreCreative(advertiser, observations));
  const numeric = Number(score.opportunity_score !== undefined ? score.opportunity_score : score.weighted_score);
  return {
    pageId: advertiser.pageId || '',
    pageName: advertiser.pageName || 'Unknown advertiser',
    searchKeywords: advertiser.searchKeywords || [],
    adCountAnalyzed: observations.length,
    ads: observations,
    opportunityScore: Number.isFinite(numeric) ? Math.max(0, Math.min(100, Math.round(numeric * 10) / 10)) : null,
    dimensionScores: score.dimension_scores || {},
    confidence: score.confidence !== undefined ? score.confidence : null,
    evidence: score.evidence || [],
    recommendedCreativeDirection: score.recommended_creative_direction || '',
    limitations: score.limitations || [],
    models: modelNames
  };
}