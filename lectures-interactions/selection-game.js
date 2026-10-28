(() => {
  const $ = id => document.getElementById(id);
  const methods = [
    {id:'single',name:'Single click', detail:'Select one point with a click.'},
    {id:'double',name:'Double click', detail:'Select a point with a double click.'},
    {id:'right',name:'Right click', detail:'Select a point with the context button.'},
    {id:'proximity',name:'Proximity', detail:'Move near a point to select it.'},
    {id:'multi',name:'Ctrl + click', detail:'Hold Ctrl and click to select multiple points.'}
  ];
  const points=Array.from({length:50},(_,i)=>({id:i,x:6+((i*43+7)%89),y:7+((i*61+11+(i%5)*9)%87)}));
  const x=d3.scaleLinear().domain([0,100]).range([50,650]),y=d3.scaleLinear().domain([0,100]).range([410,30]);
  let found=new Set(), selected=new Set(), svg, singleTimer=null, lastProximity=null, proximityId=null, suppressProximity=false;
  function refresh() {
    $('game-count').textContent=found.size;
    $('game-checklist').innerHTML=methods.map((m,i)=>`<li class="${found.has(m.id)?'discovered':''}"><span class="game-check">${found.has(m.id)?'✓':i+1}</span><span>${found.has(m.id)?`<strong>${m.name}</strong><small>${m.detail}</small>`:'<strong>Undiscovered interaction</strong>'}</span></li>`).join('');
    $('game-complete').classList.toggle('hidden',found.size!==methods.length);
    if(svg)svg.selectAll('circle').attr('fill',d=>selected.has(d.id)?'#f56600':'#9b80b1').attr('r',d=>selected.has(d.id)?8:6)
      .attr('stroke',d=>selected.has(d.id)?'#522d80':d.id===proximityId?'#f56600':'white').attr('stroke-width',d=>selected.has(d.id)?2:d.id===proximityId?3:1)
      .attr('aria-pressed',d=>String(selected.has(d.id)));
  }
  function discover(method, d, multiple=false) {
    const wasNew=!found.has(method.id);found.add(method.id);
    if(method.id==='proximity') { proximityId=d.id; }
    else if(multiple) { if(selected.has(d.id)) selected.delete(d.id); else selected.add(d.id); }
    else { selected.clear();selected.add(d.id); }
    $('game-feedback').textContent=`${wasNew?'Discovery! ':'Selected: '}${method.name}. ${method.detail}`;
    refresh();
  }
  function reset() {clearTimeout(singleTimer);singleTimer=null;found.clear();selected.clear();lastProximity=null;proximityId=null;$('game-feedback').textContent='Start exploring to find the first interaction.';refresh();}
  function draw() {
    d3.select('#game-scatter').selectAll('*').remove();
    svg=d3.select('#game-scatter').append('svg').attr('viewBox','0 0 690 455').attr('role','group').attr('aria-label','Scatterplot with 50 points. Experiment with mouse interactions.');
    svg.append('rect').attr('x',50).attr('y',30).attr('width',600).attr('height',380).attr('fill','#fff');
    svg.append('g').attr('transform','translate(0,410)').call(d3.axisBottom(x).ticks(5));
    svg.append('g').attr('transform','translate(50,0)').call(d3.axisLeft(y).ticks(5));
    svg.append('text').attr('x',350).attr('y',448).attr('text-anchor','middle').attr('font-size',12).attr('fill','#716577').text('X measurement');
    svg.append('text').attr('transform','translate(14,220) rotate(-90)').attr('text-anchor','middle').attr('font-size',12).attr('fill','#716577').text('Y measurement');
    svg.selectAll('circle').data(points).join('circle').attr('cx',d=>x(d.x)).attr('cy',d=>y(d.y)).attr('tabindex',0).attr('role','button')
      .attr('aria-label',d=>`Point ${d.id+1}, x ${d.x}, y ${d.y}`).style('cursor','pointer')
      .on('click',(event,d)=>{
        event.stopPropagation(); suppressProximity=true;
        if(event.ctrlKey){clearTimeout(singleTimer);singleTimer=null;discover(methods[4],d,true);return;}
        if(event.detail>1){clearTimeout(singleTimer);singleTimer=null;return;}
        clearTimeout(singleTimer);singleTimer=setTimeout(()=>{singleTimer=null;discover(methods[0],d);},300);
      })
      .on('dblclick',(event,d)=>{event.preventDefault();event.stopPropagation();clearTimeout(singleTimer);singleTimer=null;suppressProximity=true;discover(methods[1],d);})
      .on('contextmenu',(event,d)=>{event.preventDefault();event.stopPropagation();clearTimeout(singleTimer);singleTimer=null;suppressProximity=true;discover(methods[2],d);})
      .on('keydown',(event,d)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();discover(event.ctrlKey?methods[4]:methods[0],d, event.ctrlKey);}});
    svg.on('mousemove',event=>{
      if(event.buttons || event.ctrlKey) return;
      if(suppressProximity){suppressProximity=false;lastProximity=null;return;}
      const [px,py]=d3.pointer(event,svg.node());
      if(px<50||px>650||py<30||py>410){lastProximity=null;return;}
      let nearest=null, distance=18;
      for(const p of points){const d=Math.hypot(px-x(p.x),py-y(p.y));if(d<distance){nearest=p;distance=d;}}
      if(!nearest){lastProximity=null;if(proximityId!==null){proximityId=null;refresh();}return;}
      if(nearest.id!==lastProximity){lastProximity=nearest.id;discover(methods[3],nearest);}
    }).on('mouseleave',()=>{lastProximity=null;proximityId=null;refresh();});
    refresh();
  }
  $('next-selection-game').addEventListener('click',()=>{document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id==='selection-game-view'));window.scrollTo(0,0);draw();});
  $('selection-game-back').addEventListener('click',()=>{clearTimeout(singleTimer);document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id==='selection-styles-view'));window.scrollTo(0,0);$('next-selection-styles').click();});
  $('game-clear').addEventListener('click',()=>{clearTimeout(singleTimer);selected.clear();lastProximity=null;proximityId=null;$('game-feedback').textContent='Points cleared. Keep exploring to discover the interactions.';refresh();});
  $('game-reset').addEventListener('click',reset);
})();
