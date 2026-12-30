import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchAds } from './src/socialapis.js';
import { scoreAdvertiser } from './src/scoring.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const jobs = new Map();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (_req, res) => res.json({
  ok: true,
  service: 'meta-ad-opportunity-scout',
  configured: { socialapis: Boolean(process.env.SOCIALAPIS_API_KEY), nvidia: Boolean(process.env.NVIDIA_API_KEY) }
}));

async function discover(city, niche, target, job) {
  const searchQuery = (niche + ' ' + city).trim();
  const advertisers = new Map();
  let cursor = null;
  let pages = 0;
  const maxPages = Math.min(20, Math.max(3, Math.ceil(target / 5)));
  do {
    const result = await searchAds({ query: searchQuery, country: 'US', activeStatus: 'Active', cursor });
    job.apiCalls += 1;
    job.creditsReported.push(result.creditsDeducted || '');
    for (const ad of result.ads) {
      if (!ad.pageId) continue;
      const key = String(ad.pageId);
      if (!advertisers.has(key)) advertisers.set(key, {
        pageId: ad.pageId, pageName: ad.pageName || 'Unknown advertiser', city, niche,
        country: 'US', searchQuery, ads: []
      });
      const advertiser = advertisers.get(key);
      if (ad.archiveId && !advertiser.ads.some(item => item.archiveId === ad.archiveId)) advertiser.ads.push(ad);
    }
    cursor = result.hasNextPage ? result.nextCursor : null;
    pages += 1;
    job.discovery = { pages, apiCalls: job.apiCalls, advertisersFound: advertisers.size, target };
    job.message = 'Collecting active ads: ' + advertisers.size + ' unique advertisers found.';
  } while (cursor && pages < maxPages && advertisers.size < target);
  return [...advertisers.values()].slice(0, target);
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function runner() {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
  return results;
}

async function runJob(job, input) {
  try {
    job.status = 'discovering';
    job.message = 'Searching active US ads for ' + input.niche + ' in ' + input.city + '.';
    const advertisers = await discover(input.city, input.niche, input.target, job);
    job.totalAdvertisers = advertisers.length;
    if (!advertisers.length) {
      job.status = 'completed'; job.results = [];
      job.message = 'No advertiser records found. Try a broader niche or alternate city spelling.';
      return;
    }
    job.status = 'analyzing';
    job.message = 'Found ' + advertisers.length + ' advertisers. NVIDIA analysis is starting.';
    job.results = await mapLimit(advertisers, 2, async advertiser => {
      try { return await scoreAdvertiser(advertiser); }
      catch (error) {
        return {
          pageId: advertiser.pageId, pageName: advertiser.pageName, city: advertiser.city, niche: advertiser.niche,
          opportunityScore: null, analysisError: error.message || 'NVIDIA analysis failed.',
          ads: advertiser.ads.map(ad => ({ archiveId: ad.archiveId, adLibraryUrl: ad.adLibraryUrl, videoUrl: ad.videoUrl, imageUrl: ad.imageUrl, primaryText: ad.primaryText, destinationUrl: ad.destinationUrl }))
        };
      } finally {
        job.completedAdvertisers += 1;
        job.message = 'Analyzed ' + job.completedAdvertisers + ' of ' + advertisers.length + ' advertisers.';
      }
    });
    job.results.sort((a, b) => (b.opportunityScore == null ? -1 : b.opportunityScore) - (a.opportunityScore == null ? -1 : a.opportunityScore));
    job.status = 'completed';
    job.message = 'Finished. ' + job.results.filter(item => item.opportunityScore !== null).length + ' advertisers scored.';
  } catch (error) {
    job.status = 'failed'; job.error = error.message || 'The search failed.'; job.message = job.error;
  }
  job.updatedAt = new Date().toISOString();
}

app.post('/api/run', (req, res) => {
  const city = String(req.body.city || '').trim();
  const niche = String(req.body.niche || '').trim();
  const target = Math.max(1, Math.min(100, Number(req.body.target) || 100));
  if (!city || !niche) return res.status(400).json({ error: 'Enter both a US city and a business niche.' });
  if (!process.env.SOCIALAPIS_API_KEY) return res.status(503).json({ error: 'SOCIALAPIS_API_KEY is not configured in Render Environment.' });
  if (!process.env.NVIDIA_API_KEY) return res.status(503).json({ error: 'NVIDIA_API_KEY is not configured in Render Environment.' });
  const id = 'job_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  const job = {
    id, status: 'queued', message: 'Queued', city, niche, target, apiCalls: 0, creditsReported: [],
    discovery: { pages: 0, apiCalls: 0, advertisersFound: 0, target }, totalAdvertisers: 0,
    completedAdvertisers: 0, results: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  };
  jobs.set(id, job);
  res.status(202).json({ jobId: id });
  runJob(job, { city, niche, target });
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found. The server may have restarted; run the search again.' });
  const discoveryProgress = job.status === 'discovering' ? Math.min(25, Math.round(job.discovery.advertisersFound / Math.max(1, job.target) * 25)) : 25;
  const analysisProgress = job.totalAdvertisers ? Math.round(job.completedAdvertisers / job.totalAdvertisers * 75) : 0;
  res.json({
    id: job.id, status: job.status, message: job.message, city: job.city, niche: job.niche, target: job.target,
    apiCalls: job.apiCalls, discovery: job.discovery, totalAdvertisers: job.totalAdvertisers,
    completedAdvertisers: job.completedAdvertisers,
    progress: job.status === 'completed' ? 100 : (job.status === 'failed' ? 0 : discoveryProgress + analysisProgress),
    results: job.results, error: job.error || ''
  });
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => console.log('Meta Ad Opportunity Scout listening on ' + port));
