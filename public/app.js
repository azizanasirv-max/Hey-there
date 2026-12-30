const $ = id => document.getElementById(id);
let advertisers = [];
let scored = [];

async function request(url, body) {
  const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}
function setBusy(button, busy, label) {
  button.disabled = busy;
  if (busy) { button.dataset.original = button.textContent; button.textContent = label; }
  else if (button.dataset.original) button.textContent = button.dataset.original;
}
async function loadStatus() {
  try {
    const response = await fetch('/api/health');
    const data = await response.json();
    const missing = Object.entries(data.configured || {}).filter((entry) => !entry[1]).map((entry) => entry[0]);
    $('status').textContent = missing.length ? 'Missing: ' + missing.join(', ') : 'APIs configured';
    $('status').className = 'status ' + (missing.length ? 'warning' : 'good');
  } catch { $('status').textContent = 'Server unavailable'; $('status').className = 'status warning'; }
}
$('discover').addEventListener('click', async () => {
  const keywords = $('keywords').value.split(',').map(x => x.trim()).filter(Boolean);
  if (!keywords.length) return alert('Enter at least one keyword.');
  const button = $('discover'); setBusy(button, true, 'Searching Meta Ad Library…');
  $('summary').textContent = 'Collecting active US ads and grouping by advertiser…';
  try {
    const data = await request('/api/discover', { keywords, target: Number($('target').value) || 100 });
    advertisers = data.advertisers || []; scored = [];
    $('analyze').disabled = advertisers.length === 0; $('export').disabled = true;
    $('summary').textContent = 'Found ' + data.count + ' distinct advertisers from ' + data.apiCalls + ' API calls.';
    renderRows(advertisers.map(a => Object.assign({}, a, { opportunityScore: null })));
  } catch (error) { $('summary').textContent = error.message; }
  finally { setBusy(button, false); }
});
$('analyze').addEventListener('click', async () => {
  if (!advertisers.length) return;
  const button = $('analyze'); setBusy(button, true, 'Analyzing with NVIDIA Nemotron…');
  $('progress').style.width = '20%';
  $('summary').textContent = 'Analyzing up to three ads per advertiser. This can consume NVIDIA API credits.';
  try {
    const data = await request('/api/analyze', { advertisers });
    scored = data.results || []; $('progress').style.width = '100%';
    $('summary').textContent = 'Completed: ' + data.analyzed + ' advertisers scored. ' + (scored.length - data.analyzed) + ' failed or lacked creative data.';
    renderRows(scored); $('export').disabled = scored.length === 0;
  } catch (error) { $('summary').textContent = error.message; $('progress').style.width = '0%'; }
  finally { setBusy(button, false); }
});
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function renderRows(items) {
  const html = items.map((item, index) => {
    const evidence = (item.evidence || []).slice(0, 2).join(' · ');
    const detail = [evidence, item.recommendedCreativeDirection || item.analysisError || 'Awaiting analysis'].filter(Boolean).join(' | ');
    const score = item.opportunityScore === null || item.opportunityScore === undefined ? '—' : Number(item.opportunityScore).toFixed(1);
    const confidence = item.confidence === null || item.confidence === undefined ? '—' : item.confidence + '%';
    const count = item.adCountAnalyzed !== undefined ? item.adCountAnalyzed : (item.ads || []).length;
    return '<tr><td>' + (index + 1) + '</td><td><strong>' + escapeHtml(item.pageName || 'Unknown') + '</strong><small>' + escapeHtml(item.pageId || '') + '</small></td><td>' + count + '</td><td><span class="score">' + score + '</span></td><td>' + confidence + '</td><td class="evidence">' + escapeHtml(detail) + '</td></tr>';
  }).join('');
  $('rows').innerHTML = html || '<tr><td colspan="6" class="empty">No advertisers returned.</td></tr>';
}
$('export').addEventListener('click', () => {
  const columns = ['pageName', 'pageId', 'opportunityScore', 'confidence', 'adCountAnalyzed', 'dimensionScores', 'evidence', 'recommendedCreativeDirection', 'limitations'];
  const quote = value => '"' + String(value === undefined || value === null ? '' : value).replace(/"/g, '""') + '"';
  const lines = [columns.join(',')];
  for (const item of scored) lines.push(columns.map(key => quote(typeof item[key] === 'object' ? JSON.stringify(item[key]) : item[key])).join(','));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'meta-ad-opportunity-scores.csv'; link.click(); URL.revokeObjectURL(link.href);
});
loadStatus();