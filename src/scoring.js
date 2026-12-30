import { analyzeAds, activeModels } from './nvidia.js';

const WEIGHTS = {
  product_service_clarity: 15,
  visual_execution: 15,
  opening_hook: 15,
  storytelling_sequence: 10,
  copy_message_quality: 10,
  offer_and_cta: 10,
  brand_distinctiveness: 10,
  cinematic_video_opportunity: 15
};

export async function scoreAdvertiser(advertiser) {
  const ads = (advertiser.ads || []).slice(0, Number(process.env.MAX_ADS_PER_ADVERTISER) || 2);
  if (!ads.length) throw new Error('No usable active ad records were returned.');
  const analysis = await analyzeAds(advertiser, ads);
  const scores = analysis.dimension_scores || {};
  let weightedTotal = 0;
  let availableWeight = 0;
  const normalized = {};
  for (const [key, weight] of Object.entries(WEIGHTS)) {
    const value = scores[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      normalized[key] = Math.max(0, Math.min(100, value));
      weightedTotal += normalized[key] * weight;
      availableWeight += weight;
    } else normalized[key] = null;
  }
  const score = availableWeight ? Math.round((weightedTotal / availableWeight) * 10) / 10 : null;
  const coverage = Math.round(availableWeight);
  const modelConfidence = typeof analysis.confidence === 'number' ? Math.max(0, Math.min(100, analysis.confidence)) : 0;
  const confidence = Math.round(modelConfidence * (0.55 + 0.45 * coverage / 100));
  return {
    pageId: advertiser.pageId, pageName: advertiser.pageName, city: advertiser.city, niche: advertiser.niche,
    country: advertiser.country, searchQuery: advertiser.searchQuery,
    opportunityScore: score, confidence, scoreCoverage: coverage,
    dimensionScores: normalized, dimensionReasons: analysis.dimension_reasons || {},
    summary: analysis.overall_summary || '', bestImprovementOpportunity: analysis.best_improvement_opportunity || '',
    recommendedConcept: analysis.recommended_cinematic_concept || '', missingEvidence: analysis.missing_evidence || [],
    visualInspection: analysis.visualInspection || '', mediaEvidence: analysis.mediaEvidence || [],
    participatingModels: analysis.participatingModels || activeModels,
    adCountAnalyzed: ads.length,
    ads: ads.map(ad => ({
      archiveId: ad.archiveId, pageName: ad.pageName, primaryText: ad.primaryText, headline: ad.headline,
      description: ad.description, cta: ad.cta, destinationUrl: ad.destinationUrl, adLibraryUrl: ad.adLibraryUrl,
      videoUrl: ad.videoUrl, imageUrl: ad.imageUrl, startDate: ad.startDate, platforms: ad.platforms,
      format: ad.format, videoAnalysisNote: ad.videoAnalysisNote || ''
    })),
    models: activeModels, analyzedAt: new Date().toISOString()
  };
}
