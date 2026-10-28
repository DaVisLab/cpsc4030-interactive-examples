(() => {
  const names = ['Alder','Ashford','Bayside','Briar','Brookfield','Cedar','Clifton','Dale','Easton','Elmwood','Fairview','Fernbank','Glenwood','Harbor','Hawthorn','Hillcrest','Juniper','Kingsley','Lakewood','Maple','Meadow','Northfield','Oakridge','Parkside','Riverside','Rosewood','Silverton','Stonebridge','Westbrook','Willow'];
  const values = [48,82,36,67,95,53,76,29,88,61,42,72,99,57,33,84,46,69,91,38,64,79,52,97,31,74,44,86,59,70];
  const data = names.map((name,i) => ({name,value:values[i]}));
  const ranking = [...data].sort((a,b) => b.value-a.value);
  const tasks = [
    {title:'Find the rank.', description:'First, let’s see how you compare values in alphabetical order.', short:'Find a rank', order:'Alphabetical', target:'Ashford'},
    {title:'Find the name.', description:'Now the same data is ordered from highest value to lowest.', short:'Find a name', order:'Descending', target:'Alder'},
    {title:'Make order work for you.', description:'This time, you can change the order of the bars yourself.', short:'Use sorting', order:'Alphabetical', target:'Lakewood'}
  ];
  const key = 'order-matters-results-v1';
  const $ = id => document.getElementById(id);
  let step = 0, started = 0, sorted = false, sortUsed = false, selectedBar = null, answers = [], latest = null, previousScreen = 'intro';
  function readResults() { try { const x = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(x) ? x.filter(validResult) : []; } catch { return []; } }
  function saveResults(results) { try { localStorage.setItem(key, JSON.stringify(results)); return true; } catch { return false; } }
  function validResult(r) { return r && typeof r.id === 'string' && Array.isArray(r.answers) && r.answers.length === 3 && r.answers.every(a => a && typeof a.correct === 'boolean' && Number.isFinite(a.seconds) && a.seconds >= 0 && a.seconds < 86400); }
  const config = window.STUDY_CONFIG || {};
  const configured = /^https:\/\//.test(config.supabaseUrl || '') && !!config.supabasePublishableKey;
  const sentKey = 'order-matters-sent-v1';
  function sentIds() { try { return JSON.parse(localStorage.getItem(sentKey) || '[]'); } catch { return []; } }
  async function rpc(name, body) {
    if (!configured) throw new Error('Database not configured');
    const response = await fetch(`${config.supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
      method:'POST', headers:{'Content-Type':'application/json', apikey:config.supabasePublishableKey}, body:JSON.stringify(body)
    });
    if (!response.ok) throw new Error(`Database request failed (${response.status})`);
    const text = await response.text(); return text ? JSON.parse(text) : null;
  }
  async function syncPending() {
    const sent = sentIds();
    const pending = readResults().filter(r => !sent.includes(r.id));
    if (!configured) { setSyncStatus('Class sync is not configured. Your result is saved on this device; download it as a backup.', true); return; }
    try {
      for (const r of pending) {
        await rpc('submit_study_response', {p_id:r.id, p_answers:r.answers});
        sent.push(r.id); try { localStorage.setItem(sentKey, JSON.stringify(sent)); } catch {}
      }
      // A response that could not be stored locally still gets one direct submission attempt.
      if (latest && !sent.includes(latest.id)) {
        await rpc('submit_study_response', {p_id:latest.id, p_answers:latest.answers});
        sent.push(latest.id); try { localStorage.setItem(sentKey, JSON.stringify(sent)); } catch {};
      }
      setSyncStatus('Your response was added to the class results.', false);
    } catch { setSyncStatus('Could not connect to the class results. Your response is saved on this device when storage is available; retry or download it as a backup.', true); }
  }
  function setSyncStatus(message, retry) { $('sync-status').textContent=message; $('retry-sync').classList.toggle('hidden', !retry); }
  function show(id) { document.body.classList.toggle('taking-task', id === 'study'); document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); $('results-link').classList.toggle('hidden', id === 'study' || id === 'task-intro'); window.scrollTo(0,0); }
  function begin() { step=0; answers=[]; latest=null; showTaskIntro(); }
  function showTaskIntro() {
    const task=tasks[step];
    $('intro-step').textContent=`TASK 0${step+1} OF 03`;
    $('intro-title').textContent=task.title;
    $('intro-description').textContent=task.description;
    $('intro-question').textContent=step === 1 ? `Find and select ${task.target}.` : `What is the rank of ${task.target}?`;
    $('intro-help').textContent=step === 1 ? 'The bars will be sorted from highest value to lowest. Select the bar with this name.' : step === 2 ? 'First click Lakewood to highlight it. Then sort by value and use the highlighted bar to find its rank. The highest value is rank 1.' : 'The bars will be in alphabetical order. Rank the values from highest to lowest; the highest value is rank 1.';
    show('task-intro');
  }
  function renderTask() {
    const task = tasks[step]; sorted = step === 1; sortUsed = false; selectedBar = null;
    $('question').innerHTML = step === 1 ? `Find and select <strong>${task.target}</strong>.` : `What is the rank of <strong>${task.target}</strong>?`;
    $('selection-hint').classList.toggle('hidden', step !== 2);
    $('answer-form').classList.toggle('hidden', step === 1); $('click-instruction').classList.toggle('hidden',step !== 1);
    $('sort-button').classList.toggle('hidden',step !== 2); $('rank-input').value='';
    $('chart-hint').textContent = step === 1 ? 'Select a bar to answer. You can also use the keyboard.' : 'Each bar represents one place and its value.';
    drawChart(); started = performance.now();
  }
  function drawChart() {
    const rows = sorted ? ranking : data;
    $('order-label').textContent = sorted ? '↓ HIGHEST TO LOWEST' : 'A–Z ALPHABETICAL';
    $('sort-button').innerHTML = sorted ? 'Sort alphabetically <span>↑</span>' : 'Sort descending <span>↓</span>';
    const width=800, rowHeight=22, margin={top:8,right:45,bottom:8,left:105}, height=rows.length*rowHeight+margin.top+margin.bottom;
    const x=d3.scaleLinear().domain([0,100]).range([margin.left,width-margin.right]);
    const svg=d3.select('#chart').selectAll('svg').data([null]).join('svg').attr('viewBox',`0 0 ${width} ${height}`).attr('aria-label',`Bar chart sorted ${sorted ? 'by value descending' : 'alphabetically'}`);
    svg.selectAll('*').remove();
    const row=svg.selectAll('g.row').data(rows,d=>d.name).join('g').attr('class','row').attr('transform',(d,i)=>`translate(0,${margin.top+i*rowHeight})`);
    row.append('text').attr('x',margin.left-12).attr('y',15).attr('text-anchor','end').attr('font-size',12).attr('fill','#59665d').text(d=>d.name);
    row.append('rect').attr('x',margin.left).attr('y',3).attr('height',15).attr('width',d=>x(d.value)-margin.left).attr('fill',d=>step === 2 && d.name === selectedBar ? '#f56600' : '#bfa9d2').attr('stroke',d=>step === 2 && d.name === selectedBar ? '#522d80' : 'none').attr('stroke-width',2);
    row.append('text').attr('x',d=>x(d.value)+8).attr('y',15).attr('font-size',11).attr('fill','#6b796e').text(d=>d.value);
    if(step===1){ row.attr('tabindex',0).attr('role','button').attr('aria-label',d=>`${d.name}, value ${d.value}`).style('cursor','pointer').on('mouseenter focus',function(){d3.select(this).select('rect').attr('fill','#522d80');}).on('mouseleave blur',function(){d3.select(this).select('rect').attr('fill','#bfa9d2');}).on('click',(event,d)=>submit(d.name)).on('keydown',(event,d)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();submit(d.name);}}); }
    if(step===2){
      const selectBar = d => {
        selectedBar=d.name;
        row.attr('aria-pressed',r=>r.name===selectedBar ? 'true' : 'false')
          .attr('aria-label',r=>`${r.name}, value ${r.value}${r.name===selectedBar ? ', selected' : ''}`);
        row.select('rect').attr('fill',r=>r.name===selectedBar ? '#f56600' : '#bfa9d2')
          .attr('stroke',r=>r.name===selectedBar ? '#522d80' : 'none');
      };
      row.attr('tabindex',0).attr('role','button').attr('aria-pressed',d=>d.name===selectedBar ? 'true' : 'false')
        .attr('aria-label',d=>`${d.name}, value ${d.value}${d.name===selectedBar ? ', selected' : ''}`)
        .style('cursor','pointer')
        .on('click',(event,d)=>selectBar(d))
        .on('keydown',(event,d)=>{ if(event.key==='Enter'||event.key===' '){ event.preventDefault(); selectBar(d); } });
    }

  }
  function submit(answer) {
    const task=tasks[step], correctAnswer = step === 1 ? task.target : ranking.findIndex(d=>d.name===task.target)+1;
    answers.push({task:step+1, target:task.target, answer, correctAnswer, correct:answer===correctAnswer, seconds:Math.round((performance.now()-started)/10)/100, sortUsed:step===2 ? sortUsed : null});
    if(step<2){step++;showTaskIntro();} else { finish(); }
  }
  function finish() {
    latest={id:globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, completedAt:new Date().toISOString(), answers};
    const stored=readResults(); stored.push(latest); const saved=saveResults(stored);
    $('personal-summary').innerHTML=answers.map((a,i)=>`<div class="summary-card"><span class="small-label">TASK 0${i+1} / ${tasks[i].short.toUpperCase()}</span><h3>${a.correct?'Correct':'Not quite'}</h3><div class="metric">${a.seconds.toFixed(1)} <small>sec</small></div><p>${a.correct?'Your answer was correct.':`Correct answer: ${a.correctAnswer}.`}${i===2 ? ` ${a.sortUsed?'You used sorting.':'You did not use sorting.'}`:''}</p></div>`).join('');
    if(!saved) $('personal-summary').insertAdjacentHTML('afterend','<p class="import-message">Your browser could not save results. Download your results before leaving this page.</p>');
    show('complete');
    syncPending();
  }
  function download(records, filename){const blob=new Blob([JSON.stringify({format:'order-matters-v1',results:records},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  let refreshSequence = 0;
  async function refreshResults() {
    const sequence = ++refreshSequence;
    if (!configured) { $('import-message').textContent='Class results are unavailable until the instructor configures Supabase.'; renderResults(0, tasks.map(()=>({mean:0, accuracy:0}))); return; }
    try {
      const result = await rpc('study_results', {});
      if (sequence !== refreshSequence) return;
      if (!result || !Number.isFinite(Number(result.count)) || !Array.isArray(result.tasks) || result.tasks.length !== 3) throw new Error('Invalid results');
      $('import-message').textContent='Class results connected · updates every 5 seconds.';
      renderResults(Number(result.count), result.tasks.map(t=>({mean:Number(t.mean), stddev:t.stddev == null ? null : Number(t.stddev), accuracy:Math.round(Number(t.accuracy)*100)})));
    } catch { if(sequence === refreshSequence) $('import-message').textContent='Could not load class results. Check your connection and try Refresh results.'; }
  }
  function renderResults(count, stats){
    $('participant-count').textContent=count;
    $('results-cards').innerHTML=tasks.map((t,i)=>`<div class="result-card"><span class="small-label">TASK 0${i+1} / ${t.order.toUpperCase()}</span><h3>${t.short}</h3><div class="metric">${count?stats[i].accuracy+'%':'—'}</div><p>answered correctly${count?` · ${stats[i].mean.toFixed(1)} sec average<br>${stats[i].stddev == null ? 'Standard deviation unavailable — database update needed' : `${stats[i].stddev.toFixed(1)} sec standard deviation`}`:''}</p></div>`).join('');
    const svg=d3.select('#results-chart').selectAll('svg').data([null]).join('svg').attr('viewBox','0 0 800 180').attr('role','img').attr('aria-label','Average completion time by task');svg.selectAll('*').remove();
    if(!count){svg.append('text').attr('x',400).attr('y',95).attr('text-anchor','middle').attr('fill','#89958a').attr('font-size',14).text('No class responses yet.');return;}
    const x=d3.scaleLinear().domain([0,Math.max(1,d3.max(stats,d=>d.mean))*1.15]).range([145,740]);
    const row=svg.selectAll('g').data(stats).join('g').attr('transform',(d,i)=>`translate(0,${25+i*48})`);
    row.append('text').attr('x',0).attr('y',18).attr('font-size',12).attr('fill','#59665d').text((d,i)=>`0${i+1}  ${tasks[i].short}`);
    row.append('rect').attr('x',145).attr('width',d=>x(d.mean)-145).attr('height',25).attr('fill',(d,i)=>i===2?'#522d80':'#d3c0e1');
    row.append('text').attr('x',d=>x(d.mean)+8).attr('y',17).attr('font-size',12).attr('fill','#59665d').text(d=>`${d.mean.toFixed(1)}s`);
  }
  let comparisonSorted = false, comparisonSelected = 'Lakewood';
  function updateComparisonSelection() {
    const rows=d3.selectAll('#jump-chart g, #animated-chart g');
    rows.attr('aria-pressed',d=>String(d.name===comparisonSelected))
      .attr('aria-label',d=>`${d.name}, value ${d.value}${d.name===comparisonSelected ? ', selected' : ''}`);
    rows.select('rect').attr('fill',d=>d.name===comparisonSelected?'#f56600':'#bfa9d2')
      .attr('stroke',d=>d.name===comparisonSelected?'#522d80':'none');
    rows.select('text').attr('fill',d=>d.name===comparisonSelected?'#522d80':'#59665d')
      .attr('font-weight',d=>d.name===comparisonSelected?700:400);
  }
  function drawComparison() {
    const width=520, rowHeight=19, left=90, right=40, height=30*rowHeight+12;
    const x=d3.scaleLinear().domain([0,100]).range([left,width-right]);
    for (const id of ['jump-chart','animated-chart']) {
      const svg=d3.select(`#${id}`).selectAll('svg').data([null]).join('svg')
        .attr('viewBox',`0 0 ${width} ${height}`).attr('role','group')
        .attr('aria-label',`${id==='jump-chart' ? 'Immediate' : 'Animated'} bar chart; select a bar to highlight it in both charts`);
      svg.selectAll('*').remove();
      const row=svg.selectAll('g').data(data,d=>d.name).join('g')
        .attr('transform',(d,i)=>`translate(0,${6+i*rowHeight})`)
        .attr('tabindex',0).attr('role','button').style('cursor','pointer')
        .on('click',(event,d)=>{comparisonSelected=comparisonSelected===d.name?null:d.name;updateComparisonSelection();})
        .on('keydown',(event,d)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();comparisonSelected=comparisonSelected===d.name?null:d.name;updateComparisonSelection();}});
      row.append('text').attr('x',left-9).attr('y',13).attr('text-anchor','end').attr('font-size',11)
        .attr('fill',d=>d.name===comparisonSelected?'#522d80':'#59665d')
        .attr('font-weight',d=>d.name===comparisonSelected?700:400).text(d=>d.name);
      row.append('rect').attr('x',left).attr('y',2).attr('height',14).attr('width',d=>x(d.value)-left)
        .attr('fill',d=>d.name===comparisonSelected?'#f56600':'#bfa9d2')
        .attr('stroke',d=>d.name===comparisonSelected?'#522d80':'none').attr('stroke-width',2);
      row.append('text').attr('x',d=>x(d.value)+7).attr('y',13).attr('font-size',10).attr('fill','#6b796e').text(d=>d.value);
    }
    updateComparisonSelection();
  }
  function resetComparison() {
    d3.selectAll('#jump-chart g, #animated-chart g').interrupt();
    comparisonSorted=false; drawComparison();
    $('animate-comparison').disabled=false;
    $('comparison-status').textContent='Both charts start in alphabetical order.';
  }
  $('next-interaction').addEventListener('click',()=>{show('comparison');resetComparison();});
  $('comparison-back').addEventListener('click',()=>{show('results');refreshResults();});
  $('reset-comparison').addEventListener('click',resetComparison);
  $('animate-comparison').addEventListener('click',()=>{
    if(comparisonSorted) return;
    comparisonSorted=true; $('animate-comparison').disabled=true;
    $('comparison-status').textContent='Sorting from highest to lowest…';
    const positions=new Map(ranking.map((d,i)=>[d.name,i]));
    const position=d=>`translate(0,${6+positions.get(d.name)*19})`;
    d3.select('#jump-chart').selectAll('g').attr('transform',position);
    d3.select('#animated-chart').selectAll('g').transition().duration(2200).ease(d3.easeCubicInOut)
      .attr('transform',position).on('end',()=>{ $('comparison-status').textContent='Both charts are sorted from highest to lowest. Reset to watch again.'; });
  });
  $('start').addEventListener('click',begin);
  $('next-task').addEventListener('click',()=>{ show('study'); renderTask(); });
  $('answer-form').addEventListener('submit',e=>{e.preventDefault();const n=Number($('rank-input').value);if(Number.isInteger(n)&&n>=1&&n<=30) submit(n);});
  $('sort-button').addEventListener('click',()=>{sorted=!sorted;sortUsed=true;drawChart();});
  $('results-link').addEventListener('click',()=>{const active=document.querySelector('.screen.active').id;if(active==='study'){return;} previousScreen=active==='results'?'intro':active;show('results');refreshResults();});
  $('see-results').addEventListener('click',()=>{previousScreen='complete';show('results');refreshResults();});
  $('back-button').addEventListener('click',()=>show(previousScreen));
  $('restart').addEventListener('click',begin);
  $('download').addEventListener('click',()=>{if(latest)download([latest],'order-matters-response.json');});
  $('retry-sync').addEventListener('click',syncPending);
  $('refresh-results').addEventListener('click',refreshResults);
  setInterval(()=>{ if(document.querySelector('#results.active')) refreshResults(); },5000);
  if (configured && readResults().some(r=>!sentIds().includes(r.id))) syncPending();
})();
