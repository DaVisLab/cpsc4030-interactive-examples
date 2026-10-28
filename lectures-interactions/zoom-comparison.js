(() => {
  const $=id=>document.getElementById(id);
  const centers=[[115,105],[225,170],[355,110],[450,230],[155,310],[315,300],[485,365],[265,230]];
  const points=Array.from({length:192},(_,i)=>{
    const c=centers[i%centers.length],n=Math.floor(i/centers.length),angle=n*2.39996+(i%8)*.4,r=4+Math.sqrt(n)*6;
    return {id:i,x:c[0]+r*Math.cos(angle),y:c[1]+r*Math.sin(angle)};
  });
  const width=600,height=450,margin={left:42,top:20,right:20,bottom:38};
  const extent=[[margin.left,margin.top],[width-margin.right,height-margin.bottom]];
  const views={};
  function makeChart(type) {
    const holder=d3.select(`#${type}-chart`);holder.selectAll('*').remove();
    const svg=holder.append('svg').attr('viewBox',`0 0 ${width} ${height}`).attr('role','img')
      .attr('aria-label',`${type==='geo'?'Geometric':'Semantic'} zoom scatterplot. Use the buttons to zoom or drag to pan.`);
    const clipId=`${type}-clip`;
    svg.append('defs').append('clipPath').attr('id',clipId).append('rect').attr('x',margin.left).attr('y',margin.top)
      .attr('width',width-margin.left-margin.right).attr('height',height-margin.top-margin.bottom);
    svg.append('rect').attr('x',margin.left).attr('y',margin.top).attr('width',width-margin.left-margin.right)
      .attr('height',height-margin.top-margin.bottom).attr('fill','#fffaf5').attr('stroke','#eadbcc');
    const clipped=svg.append('g').attr('clip-path',`url(#${clipId})`);
    const marks=clipped.append('g');
    const x=d3.scaleLinear().domain([0,540]).range([margin.left,width-margin.right]);
    const y=d3.scaleLinear().domain([0,400]).range([height-margin.bottom,margin.top]);
    const gx=svg.append('g').attr('transform',`translate(0,${height-margin.bottom})`);
    const gy=svg.append('g').attr('transform',`translate(${margin.left},0)`);
    if(type==='geo') marks.selectAll('circle').data(points).join('circle').attr('cx',d=>x(d.x)).attr('cy',d=>y(d.y)).attr('r',4)
      .attr('fill','#8863a2').attr('opacity',.8).attr('stroke','#fff').attr('stroke-width',.7);
    let clusterScale = null, clusters = [];
    function render(transform) {
      gx.call(d3.axisBottom(transform.rescaleX(x)).ticks(5)); gy.call(d3.axisLeft(transform.rescaleY(y)).ticks(5));
      if(type==='geo') {
        marks.attr('transform',transform);
        marks.selectAll('circle').attr('r',4/transform.k).attr('stroke-width',.7/transform.k);
        return;
      }
      if (clusterScale !== transform.k) {
        clusterScale=transform.k;
        const bins=new Map(),size=45;
        // Bin all points using scaled coordinates without translation. Panning
        // moves the same clusters; zooming recomputes their membership.
        for(const p of points){
          const px=x(p.x),py=y(p.y);
          const key=`${Math.floor(px*transform.k/size)},${Math.floor(py*transform.k/size)}`;
          if(!bins.has(key))bins.set(key,{key,count:0,x:0,y:0});
          const bin=bins.get(key);bin.count++;bin.x+=px;bin.y+=py;
        }
        clusters=Array.from(bins.values(),b=>({...b,x:b.x/b.count,y:b.y/b.count}));
      }
      const group=marks.selectAll('g.cluster').data(clusters,d=>d.key).join(enter=>{const g=enter.append('g').attr('class','cluster');g.append('circle');g.append('text');return g;});
      group.attr('transform',d=>`translate(${transform.applyX(d.x)},${transform.applyY(d.y)})`);
      group.select('circle').attr('r',d=>d.count===1?4:Math.min(23,8+Math.sqrt(d.count)*2.7))
        .attr('fill',d=>d.count===1?'#8863a2':'#522d80').attr('fill-opacity',.85).attr('stroke','#fff').attr('stroke-width',1.5);
      group.select('text').attr('text-anchor','middle').attr('dy','.35em').attr('font-size',10).attr('font-weight',700).attr('fill','white').text(d=>d.count>1?d.count:'');
    }
    const zoom=d3.zoom().scaleExtent([1,12]).extent(extent).translateExtent(extent).on('zoom',event=>render(event.transform));
    svg.call(zoom).on('dblclick.zoom',null);render(d3.zoomIdentity);views[type]={svg,zoom};
    $(`${type}-in`).onclick=()=>svg.transition().duration(250).call(zoom.scaleBy,2);
    $(`${type}-out`).onclick=()=>svg.transition().duration(250).call(zoom.scaleBy,.5);
    $(`${type}-reset`).onclick=()=>svg.transition().duration(250).call(zoom.transform,d3.zoomIdentity);
  }
  $('next-zoom').addEventListener('click',()=>{document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id==='zoom-view'));window.scrollTo(0,0);makeChart('geo');makeChart('semantic');});
  $('zoom-back').addEventListener('click',()=>{document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id==='selection-game-view'));window.scrollTo(0,0);});
})();
