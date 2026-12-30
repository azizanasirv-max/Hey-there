const $ = id => document.getElementById(id);
let results = [];
let timer = null;
const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}
function setStatus(text, state) { $('status').textContent = text; $('status').className = 'status ' + (state || ''); }
$('start').addEventListener('click', async () => {
  const city = $('city').value.trim(), niche = $('niche').value.trim();
  if (!city || !niche) return alert('Enter both city and niche.');
  $('start').disabled = true; $('start').textContent = 'Starting workflow…';
  results = []; $('cards').innerHTML = '<div class="empty">Connecting to SocialAPIs…</div>';
  try {
    const job = await api('/api/run', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({city,niche,target:Number($('target').value)})});
    poll(job.jobId);
  } catch (e) {
    setStatus('Setup needed','bad'); $('message').textContent = e.message;
    $('start').disabled = false; $('start').innerHTML = 'Start discovery and AI scoring <span>→</span>';
  }
});
async function poll(id) {
  if (timer) clearInterval(timer);
  const update = async () => {
    try {
      const data = await api('/api/jobs/' + encodeURIComponent(id));
      setStatus(data.status, data.status === 'failed' ? 'bad' : data.status === 'completed' ? 'good' : 'working');
      $('message').textContent = data.message;
      $('barfill').style.width = data.progress + '%';
      $('found').textContent = data.discovery ? data.discovery.advertisersFound : data.totalAdvertisers;
      $('done').textContent = data.completedAdvertisers;
      $('calls').textContent = data.apiCalls;
      if (data.results && data.results.length) { results = data.results; render(); }
      if (data.status === 'completed' || data.status === 'failed') {
        clearInterval(timer); timer = null; $('start').disabled = false;
        $('start').innerHTML = 'Run another search <span>→</span>';
        $('csv').disabled = results.length === 0;
      }
    } catch (e) { clearInterval(timer); timer = null; setStatus('Connection lost','bad'); $('message').textContent = e.message; $('start').disabled = false; }
  };
  await update(); timer = setInterval(update, 2500);
}
function render() {
  if (!results.length) { $('cards').innerHTML = '<div class="empty">No advertisers returned.</div>'; return; }
  $('cards').innerHTML = results.map((r,i) => {
    const ads = (r.ads || []).map(ad => {
      const media = ad.videoUrl ? '<a href="'+esc(ad.videoUrl)+'" target="_blank" rel="noopener">Open video</a>' : ad.imageUrl ? '<a href="'+esc(ad.imageUrl)+'" target="_blank" rel="noopener">Open image</a>' : '<span class="muted">No media URL</span>';
      const library = ad.adLibraryUrl ? '<a href="'+esc(ad.adLibraryUrl)+'" target="_blank" rel="noopener">Meta Ad Library</a>' : '';
      const landing = ad.destinationUrl ? '<a href="'+esc(ad.destinationUrl)+'" target="_blank" rel="noopener">Landing page</a>' : '';
      return '<div class="adrow"><div class="adlinks">'+media+' '+library+' '+landing+'</div><p>'+esc(ad.primaryText || ad.headline || 'No ad copy returned')+'</p><small>'+esc(ad.cta || '')+' · '+esc(ad.startDate || '')+'</small></div>';
    }).join('');
    const dims = Object.entries(r.dimensionScores || {}).filter(x => x[1] !== null).map(([k,v]) => '<div class="dim"><span>'+esc(k.replaceAll('_',' '))+'</span><b>'+Number(v).toFixed(0)+'</b></div>').join('');
    return '<article class="prospect"><div class="cardtop"><div><div class="rank">#'+(i+1)+' · '+esc(r.niche || '')+'</div><h3>'+esc(r.pageName)+'</h3><div class="meta">Page ID: '+esc(r.pageId)+' · '+esc(r.city || '')+'</div></div><div class="scorebox"><b>'+(r.opportunityScore == null ? '—' : Number(r.opportunityScore).toFixed(1))+'</b><small>OPPORTUNITY</small></div></div>'+
      (r.analysisError ? '<div class="error">'+esc(r.analysisError)+'</div>' : '<p class="summary">'+esc(r.summary || '')+'</p><div class="dimgrid">'+dims+'</div><div class="recommend"><b>Creative opportunity</b><p>'+esc(r.bestImprovementOpportunity || r.recommendedConcept || '')+'</p><b>Suggested direction</b><p>'+esc(r.recommendedConcept || '')+'</p><small>Confidence '+esc(r.confidence)+'% · Evidence coverage '+esc(r.scoreCoverage)+'%</small></div>')+
      '<div class="ads"><b>Ads analyzed ('+(r.adCountAnalyzed || (r.ads || []).length)+')</b>'+ads+'</div></article>';
  }).join('');
}
$('csv').addEventListener('click', () => {
  const cols = ['pageName','pageId','city','niche','opportunityScore','confidence','scoreCoverage','summary','bestImprovementOpportunity','recommendedConcept','ads'];
  const quote = v => '"'+String(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v).replace(/"/g,'""')+'"';
  const lines = [cols.join(',')].concat(results.map(r => cols.map(k => quote(r[k])).join(',')));
  const blob = new Blob([lines.join('\n')],{type:'text/csv;charset=utf-8'}), url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download='meta-ad-opportunities.csv'; a.click(); URL.revokeObjectURL(url);
});
