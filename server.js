import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchAds } from './src/socialapis.js';
import { analyzeAdvertiser } from './src/scoring.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'meta-ad-opportunity-scout',
    configured: {
      socialapis: Boolean(process.env.SOCIALAPIS_API_KEY),
      nvidia: Boolean(process.env.NVIDIA_API_KEY)
    }
  });
});

app.post('/api/discover', async (req, res) => {
  try {
    if (!process.env.SOCIALAPIS_API_KEY) return res.status(503).json({ error: 'SOCIALAPIS_API_KEY is not configured.' });
    const keywords = Array.isArray(req.body.keywords) ? req.body.keywords.map(v => String(v).trim()).filter(Boolean).slice(0, 15) : [];
    const target = Math.max(1, Math.min(100, Number(req.body.target) || 100));
    if (!keywords.length) return res.status(400).json({ error: 'Enter at least one search keyword.' });

    const advertisers = new Map();
    let apiCalls = 0;
    for (const keyword of keywords) {
      let cursor = null;
      let pages = 0;
      do {
        const result = await searchAds({ query: keyword, country: 'US', activeStatus: 'Active', sort_data: 'recent', end_cursor: cursor });
        apiCalls += 1;
        for (const ad of result.ads) {
          const pageId = ad.pageId || ad.pageName || ad.archiveId;
          if (!pageId) continue;
          const key = String(pageId).toLowerCase();
          if (!advertisers.has(key)) advertisers.set(key, { pageId: ad.pageId || '', pageName: ad.pageName || 'Unknown advertiser', ads: [], searchKeywords: [] });
          const advertiser = advertisers.get(key);
          if (!advertiser.searchKeywords.includes(keyword)) advertiser.searchKeywords.push(keyword);
          if (ad.archiveId && !advertiser.ads.some(x => x.archiveId === ad.archiveId)) advertiser.ads.push(ad);
        }
        cursor = result.nextCursor || null;
        pages += 1;
      } while (cursor && pages < 4 && advertisers.size < target);
      if (advertisers.size >= target) break;
    }
    const results = [...advertisers.values()].slice(0, target);
    res.json({ advertisers: results, count: results.length, apiCalls, target, note: 'Distinct advertiser count uses Meta Page IDs where available. Results depend on provider coverage and search terms.' });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || 'Ad discovery failed.' });
  }
});

app.post('/api/analyze', async (req, res) => {
  try {
    if (!process.env.NVIDIA_API_KEY) return res.status(503).json({ error: 'NVIDIA_API_KEY is not configured.' });
    const advertisers = Array.isArray(req.body.advertisers) ? req.body.advertisers.slice(0, 100) : [];
    if (!advertisers.length) return res.status(400).json({ error: 'No advertisers supplied for analysis.' });
    const output = [];
    for (const advertiser of advertisers) {
      try {
        output.push(await analyzeAdvertiser(advertiser));
      } catch (error) {
        output.push({ pageId: advertiser.pageId || '', pageName: advertiser.pageName || 'Unknown advertiser', analysisError: error.message || 'Analysis failed', opportunityScore: null });
      }
    }
    output.sort((a, b) => (b.opportunityScore === null ? -1 : b.opportunityScore) - (a.opportunityScore === null ? -1 : a.opportunityScore));
    res.json({ results: output, analyzed: output.filter(x => x.opportunityScore !== null).length });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Analysis failed.' });
  }
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => console.log('Meta Ad Opportunity Scout listening on ' + port));