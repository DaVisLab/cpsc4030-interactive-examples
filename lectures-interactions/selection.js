(() => {
  const $ = id => document.getElementById(id);
  const categories = ['Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm', 'Fir', 'Maple', 'Oak'];
  const points = Array.from({length:30}, (_,i) => ({
    id:i, category:categories[i % categories.length],
    x: 8 + ((i * 37 + 13) % 83), y: 9 + ((i * 53 + 17 + (i % 4)*7) % 82)
  }));
  const counts = categories.map(name => ({name, count:points.filter(p=>p.category===name).length}));
  const selected = new Set();
  let brushGroup, brush, scatter;
  const x = d3.scaleLinear().domain([0,100]).range([50, 490]);
  const y = d3.scaleLinear().domain([0,100]).range([350, 30]);
  function setSelection(ids) { selected.clear(); ids.forEach(id=>selected.add(id)); update(); }
  function clearBrush() { if(brushGroup) brushGroup.call(brush.move, null); }
  function update() {
    $('selection-count').textContent = `${selected.size} SELECTED`;
    scatter.selectAll('circle.observation')
      .attr('fill',d=>selected.has(d.id)?'#f56600':'#9b80b1')
      .attr('stroke',d=>selected.has(d.id)?'#522d80':'white')
      .attr('r',d=>selected.has(d.id)?7:5.5)
      .attr('aria-pressed',d=>String(selected.has(d.id)));
    const bars=d3.select('#selection-bars');
    bars.selectAll('rect.selected-count').attr('width',d=>barX(points.filter(p=>p.category===d.name && selected.has(p.id)).length));
    bars.selectAll('text.count-label').text(d=>`${points.filter(p=>p.category===d.name && selected.has(p.id)).length} / ${d.count}`);
    bars.selectAll('g.category').attr('aria-label',d=>`${d.name}: ${points.filter(p=>p.category===d.name && selected.has(p.id)).length} of ${d.count} selected`);
  }
  const barX=d3.scaleLinear().domain([0,4]).range([0,300]);
  function draw() {
    d3.select('#selection-scatter').selectAll('*').remove();
    d3.select('#selection-bars').selectAll('*').remove();
    scatter=d3.select('#selection-scatter').append('svg').attr('viewBox','0 0 530 430').attr('role','group').attr('aria-label','Scatterplot of 30 observations');
    const xAxis=d3.axisBottom(x).ticks(5), yAxis=d3.axisLeft(y).ticks(5);
    scatter.append('g').attr('transform','translate(0,350)').call(xAxis);
    scatter.append('g').attr('transform','translate(50,0)').call(yAxis);
    scatter.append('text').attr('x',270).attr('y',428).attr('text-anchor','middle').attr('font-size',12).attr('fill','#716577').text('X measurement');
    scatter.append('text').attr('transform','translate(14,190) rotate(-90)').attr('text-anchor','middle').attr('font-size',12).attr('fill','#716577').text('Y measurement');
    const plotBackground=scatter.append('rect').attr('x',50).attr('y',30).attr('width',440).attr('height',320).attr('fill','transparent').style('cursor','crosshair');
    const pointMarks=scatter.selectAll('circle.observation').data(points).join('circle').attr('class','observation')
      .attr('cx',d=>x(d.x)).attr('cy',d=>y(d.y)).attr('tabindex',0).attr('role','button')
      .attr('aria-label',d=>`${d.category} observation ${d.id+1}, x ${d.x}, y ${d.y}`)
      .style('cursor','pointer').on('click',(event,d)=>{ clearBrush(); setSelection(selected.size===1 && selected.has(d.id)?[]:[d.id]); })
      .on('keydown',(event,d)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();clearBrush();setSelection(selected.size===1 && selected.has(d.id)?[]:[d.id]);}});
    const path=scatter.append('path').attr('fill','#f566002a').attr('stroke','#aa4100').attr('stroke-width',2).attr('pointer-events','none');
    let polygon=[], moved=false;
    const lasso=d3.drag().container(()=>scatter.node()).clickDistance(4)
      .on('start',event=>{polygon=[[event.x,event.y]];moved=false;path.attr('d',null);})
      .on('drag',event=>{polygon.push([event.x,event.y]);if(Math.hypot(event.x-polygon[0][0],event.y-polygon[0][1])>=4) moved=true;if(moved) path.attr('d',d3.line()(polygon));})
      .on('end',()=>{if(moved && polygon.length>=3){clearBrush();setSelection(points.filter(p=>d3.polygonContains(polygon,[x(p.x),y(p.y)])).map(p=>p.id));}path.attr('d',null);});
    plotBackground.call(lasso); pointMarks.call(lasso);
    scatter.append('rect').attr('x',50).attr('y',375).attr('width',440).attr('height',25).attr('fill','#f4edf8').attr('stroke','#d4c0e2');
    brush=d3.brushX().extent([[50,375],[490,400]]).on('brush end',event=>{
      if(!event.sourceEvent) return;
      if(!event.selection){setSelection([]);return;}
      const [lo,hi]=event.selection;setSelection(points.filter(p=>x(p.x)>=lo && x(p.x)<=hi).map(p=>p.id));
    });
    brushGroup=scatter.append('g').attr('class','axis-brush').call(brush);
    const svg=d3.select('#selection-bars').append('svg').attr('viewBox','0 0 470 360').attr('role','group').attr('aria-label','Category counts; click a bar to select its observations');
    const rows=svg.selectAll('g.category').data(counts).join('g').attr('class','category')
      .attr('transform',(d,i)=>`translate(0,${24+i*39})`).attr('tabindex',0).attr('role','button').style('cursor','pointer');
    function choose(d) {clearBrush(); const ids=points.filter(p=>p.category===d.name).map(p=>p.id);const already=ids.length===selected.size && ids.every(id=>selected.has(id));setSelection(already?[]:ids);}
    rows.on('click',(event,d)=>choose(d)).on('keydown',(event,d)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(d);}});
    rows.append('text').attr('x',80).attr('y',16).attr('text-anchor','end').attr('font-size',12).attr('fill','#59665d').text(d=>d.name);
    rows.append('rect').attr('x',90).attr('width',d=>barX(d.count)).attr('height',21).attr('fill','#e5d9ed');
    rows.append('rect').attr('class','selected-count').attr('x',90).attr('height',21).attr('fill','#f56600');
    rows.append('text').attr('class','count-label').attr('x',405).attr('y',16).attr('font-size',11).attr('fill','#716577');
    update();
  }
  $('clear-selection').addEventListener('click',()=>{clearBrush();setSelection([]);});
  $('next-selection').addEventListener('click',()=>{
    document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id==='selection-view'));
    window.scrollTo(0,0);draw();
  });
  $('selection-back').addEventListener('click',()=>{document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id==='comparison'));window.scrollTo(0,0);});
})();
