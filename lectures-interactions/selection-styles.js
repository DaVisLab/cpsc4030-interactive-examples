(() => {
  const $ = id => document.getElementById(id);
  const points = Array.from({length:30}, (_,i) => ({id:i, x:8+((i*37+13)%83), y:9+((i*53+17+(i%4)*7)%82), selected:[2,9,19,26].includes(i)}));
  const examples = [
    {id:'color', title:'Color', description:'Selected points use a contrasting color.'},
    {id:'opacity', title:'Transparency', description:'Unselected points fade into the background.'},
    {id:'border', title:'Border', description:'Selected points gain a darker outline.'},
    {id:'size', title:'Size', description:'Selected points appear larger.'},
    {id:'jitter', title:'Jitter', description:'Selected points move gently around their positions.'}
  ];
  let animationFrame = null;
  function stopAnimation() { if(animationFrame !== null) cancelAnimationFrame(animationFrame); animationFrame=null; }
  function draw() {
    stopAnimation();
    const gallery=d3.select('#selection-style-gallery');gallery.selectAll('*').remove();
    const x=d3.scaleLinear().domain([0,100]).range([35,355]), y=d3.scaleLinear().domain([0,100]).range([230,20]);
    for (const example of examples) {
      const card=gallery.append('article').attr('class','selection-style-card');
      card.append('span').attr('class','small-label').text('SAME FOUR POINTS');
      card.append('h2').text(example.title);
      card.append('p').text(example.description);
      const svg=card.append('svg').attr('viewBox','0 0 380 265').attr('role','img').attr('aria-label',`${example.title} example with four selected points`);
      svg.append('g').attr('transform','translate(0,230)').call(d3.axisBottom(x).ticks(4));
      svg.append('g').attr('transform','translate(35,0)').call(d3.axisLeft(y).ticks(4));
      svg.selectAll('circle').data(points).join('circle').attr('cx',d=>x(d.x)).attr('cy',d=>y(d.y))
        .attr('class',d=>example.id==='jitter' && d.selected?'jitter-point':null)
        .attr('r',d=>example.id==='size' && d.selected?10:6)
        .attr('fill',d=>example.id==='color' && d.selected?'#f56600':'#9274aa')
        .attr('opacity',d=>example.id==='opacity' && !d.selected ? 0.17 : 1)
        .attr('stroke',d=>example.id==='border' && d.selected?'#30213f':'white')
        .attr('stroke-width',d=>example.id==='border' && d.selected?3:1);
    }
    const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion) {
      const jitter=gallery.selectAll('.jitter-point');
      const animate=time=>{jitter.attr('transform',d=>`translate(${(2.8*Math.sin(time/180+d.id)).toFixed(2)},${(2.8*Math.cos(time/160+d.id*1.7)).toFixed(2)})`);animationFrame=requestAnimationFrame(animate);};
      animationFrame=requestAnimationFrame(animate);
    } else {
      gallery.select('.selection-style-card:last-child p').text('Movement is paused because reduced motion is enabled.');
    }
  }
  $('next-selection-styles').addEventListener('click',()=>{document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id==='selection-styles-view'));window.scrollTo(0,0);draw();});
  $('selection-styles-back').addEventListener('click',()=>{stopAnimation();document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id==='selection-view'));window.scrollTo(0,0);});
  $('results-link').addEventListener('click',stopAnimation);
  $('next-selection-game').addEventListener('click',stopAnimation);
})();
