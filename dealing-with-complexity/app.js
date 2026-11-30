const DATA_URL = 'https://raw.githubusercontent.com/mwaskom/seaborn-data/master/diamonds.csv';
const modes = {
  fisheye: { index: '01', title: 'Fisheye lens', hint: 'MOVE YOUR POINTER OVER THE PLOT' },
  zoom: { index: '02', title: 'Pan & zoom', hint: 'SCROLL TO ZOOM / DRAG TO PAN' },
  sliders: { index: '03', title: 'Slider filter', hint: 'ADJUST THE SLIDERS BELOW' },
  brush: { index: '04', title: 'Brush & filter', hint: 'SELECT A RANGE IN THE HISTOGRAM' },
  density: { index: '05', title: 'Density plot', hint: 'CONTOURS SHOW CONCENTRATION' }
};

const area = document.querySelector('#chart-area');
const canvas = document.querySelector('#plot');
const context = canvas.getContext('2d');
const svg = d3.select('#chart');
const controls = document.querySelector('#controls');
const message = document.querySelector('#chart-message');
const margin = { top: 20, right: 20, bottom: 55, left: 67 };
const lensRadius = 90;
let data = [];
let labelCandidates = [];
let mode = 'fisheye';
let width, height, innerWidth, innerHeight, xScale, yScale, overlay;
let transform = d3.zoomIdentity;
let lens = null;
let depthExtent, tableExtent;
let maxDepth, maxTable;
let brushRange = null;
let densityBandwidth = 24;
let animationFrame = null;

const zoom = d3.zoom().scaleExtent([1, 16]).on('zoom', event => {
  transform = event.transform;
  render();
});

function setupChart() {
  const bounds = area.getBoundingClientRect();
  width = bounds.width;
  height = bounds.height;
  innerWidth = width - margin.left - margin.right;
  innerHeight = height - margin.top - margin.bottom;
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  svg.attr('viewBox', `0 0 ${width} ${height}`);
  xScale = d3.scaleLinear().domain([0, d3.max(data, point => point.carat)]).nice().range([0, innerWidth]);
  yScale = d3.scaleLinear().domain([0, d3.max(data, point => point.price)]).nice().range([innerHeight, 0]);
  svg.selectAll('*').remove();
  const plot = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
  plot.append('g').attr('class', 'grid');
  plot.append('g').attr('class', 'axis x-axis').attr('transform', `translate(0,${innerHeight})`);
  plot.append('g').attr('class', 'axis y-axis');
  plot.append('text').attr('class', 'axis-label').attr('x', innerWidth / 2).attr('y', innerHeight + 44).attr('text-anchor', 'middle').text('CARAT WEIGHT (ct)');
  plot.append('text').attr('class', 'axis-label').attr('transform', 'rotate(-90)').attr('x', -innerHeight / 2).attr('y', -52).attr('text-anchor', 'middle').text('PRICE (USD)');
  plot.append('circle').attr('class', 'lens-ring').style('display', 'none');
  overlay = plot.append('rect').attr('class', 'plot-overlay').attr('width', innerWidth).attr('height', innerHeight);
  overlay.on('pointermove', event => {
    if (mode !== 'fisheye') return;
    lens = d3.pointer(event, overlay.node());
    scheduleRender();
  }).on('pointerleave', () => {
    if (mode === 'fisheye') { lens = null; render(); }
  });
  configureInteraction();
  renderControls();
  render();
}

function configureInteraction() {
  overlay.on('.zoom', null).style('cursor', mode === 'zoom' ? 'grab' : mode === 'fisheye' ? 'crosshair' : 'default');
  if (mode === 'zoom') {
    zoom.extent([[0, 0], [innerWidth, innerHeight]]).translateExtent([[0, 0], [innerWidth, innerHeight]]);
    overlay.call(zoom).call(zoom.transform, transform).on('dblclick.zoom', null);
  }
}

function scheduleRender() {
  if (animationFrame) return;
  animationFrame = requestAnimationFrame(() => { animationFrame = null; render(); });
}

function selectedData() {
  if (mode === 'sliders') return data.filter(point => point.depth <= maxDepth && point.table <= maxTable);
  if (mode === 'brush' && brushRange) return data.filter(point => point.depth >= brushRange[0] && point.depth <= brushRange[1]);
  return data;
}

function pointPosition(point, currentX, currentY) {
  let pointX = currentX(point.carat);
  let pointY = currentY(point.price);
  if (mode === 'fisheye' && lens) {
    const deltaX = pointX - lens[0], deltaY = pointY - lens[1];
    const distance = Math.hypot(deltaX, deltaY);
    if (distance < lensRadius && distance > 0) {
      const factor = 4 / (3 * distance / lensRadius + 1);
      pointX = lens[0] + deltaX * factor;
      pointY = lens[1] + deltaY * factor;
    }
  }
  return [pointX, pointY];
}

function drawLabels(currentX, currentY) {
  if (mode !== 'zoom' && (mode !== 'fisheye' || !lens)) return;
  const placed = [];
  const limit = mode === 'fisheye' ? 4 : 8;
  context.font = '10px sans-serif';
  context.textBaseline = 'middle';
  for (const point of labelCandidates) {
    const [pointX, pointY] = pointPosition(point, currentX, currentY);
    if (pointX < 0 || pointX > innerWidth || pointY < 0 || pointY > innerHeight) continue;
    if (mode === 'fisheye' && Math.hypot(pointX - lens[0], pointY - lens[1]) > lensRadius) continue;
    const text = `${point.carat.toFixed(2)} ct · $${d3.format(',')(point.price)}`;
    const labelWidth = context.measureText(text).width + 8;
    const labelHeight = 16;
    const positions = [[pointX + 5, pointY - 19], [pointX + 5, pointY + 4], [pointX - labelWidth - 5, pointY - 19], [pointX - labelWidth - 5, pointY + 4]];
    const position = positions.find(([labelX, labelY]) => {
      if (labelX < 0 || labelY < 0 || labelX + labelWidth > innerWidth || labelY + labelHeight > innerHeight) return false;
      if (mode === 'fisheye' && [[labelX, labelY], [labelX + labelWidth, labelY], [labelX, labelY + labelHeight], [labelX + labelWidth, labelY + labelHeight]].some(([cornerX, cornerY]) => Math.hypot(cornerX - lens[0], cornerY - lens[1]) > lensRadius)) return false;
      return placed.every(box => labelX + labelWidth + 3 < box.x || labelX > box.x + box.width + 3 || labelY + labelHeight + 3 < box.y || labelY > box.y + box.height + 3);
    });
    if (!position) continue;
    const [labelX, labelY] = position;
    context.strokeStyle = '#d37653';
    context.lineWidth = 0.8;
    context.beginPath();
    context.moveTo(pointX, pointY);
    context.lineTo(Math.max(labelX, Math.min(pointX, labelX + labelWidth)), Math.max(labelY, Math.min(pointY, labelY + labelHeight)));
    context.stroke();
    context.fillStyle = '#d37653';
    context.beginPath();
    context.arc(pointX, pointY, 2.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 255, 255, 0.94)';
    context.fillRect(labelX, labelY, labelWidth, labelHeight);
    context.fillStyle = '#284b39';
    context.fillText(text, labelX + 4, labelY + labelHeight / 2);
    placed.push({ x: labelX, y: labelY, width: labelWidth, height: labelHeight });
    if (placed.length >= limit) break;
  }
}

function render() {
  if (!data.length) return;
  const currentX = mode === 'zoom' ? transform.rescaleX(xScale) : xScale;
  const currentY = mode === 'zoom' ? transform.rescaleY(yScale) : yScale;
  const selected = selectedData();
  document.querySelector('#visible-count').textContent = d3.format(',')(selected.length);
  document.querySelector('#count-label').textContent = mode === 'zoom' ? 'diamonds in dataset' : mode === 'density' ? 'diamonds represented' : 'diamonds shown';
  svg.select('.x-axis').call(d3.axisBottom(currentX).ticks(Math.max(3, innerWidth / 100)).tickSizeOuter(0));
  svg.select('.y-axis').call(d3.axisLeft(currentY).ticks(5).tickFormat(value => value === 0 ? '$0' : `$${value / 1000}k`).tickSizeOuter(0));
  svg.select('.grid').call(d3.axisLeft(currentY).ticks(5).tickSize(-innerWidth).tickFormat(''));
  context.clearRect(0, 0, width, height);
  context.save();
  context.translate(margin.left, margin.top);
  context.beginPath();
  context.rect(0, 0, innerWidth, innerHeight);
  context.clip();
  if (mode === 'density') {
    const contours = d3.contourDensity().x(point => xScale(point.carat)).y(point => yScale(point.price)).size([innerWidth, innerHeight]).cellSize(1).bandwidth(densityBandwidth).thresholds(24)(data);
    const color = d3.scaleSequential(d3.interpolateYlGn).domain([0, d3.max(contours, contour => contour.value) || 1]);
    const path = d3.geoPath(d3.geoIdentity(), context);
    contours.forEach(contour => { context.beginPath(); path(contour); context.fillStyle = color(contour.value); context.fill(); });
  } else {
    context.fillStyle = mode === 'fisheye' && lens ? 'rgba(58, 112, 80, 0.25)' : 'rgba(58, 112, 80, 0.19)';
    for (const point of selected) {
      const [pointX, pointY] = pointPosition(point, currentX, currentY);
      if (pointX >= 0 && pointX <= innerWidth && pointY >= 0 && pointY <= innerHeight) {
        context.beginPath(); context.arc(pointX, pointY, 1.5, 0, Math.PI * 2); context.fill();
      }
    }
    drawLabels(currentX, currentY);
  }
  context.restore();
  svg.select('.lens-ring').style('display', mode === 'fisheye' && lens ? null : 'none').attr('cx', lens ? lens[0] : 0).attr('cy', lens ? lens[1] : 0).attr('r', lensRadius);
}

function renderControls() {
  controls.innerHTML = '';
  if (mode === 'sliders') {
    controls.innerHTML = `<div class="control-row"><div class="control-group"><div class="control-title"><label for="depth-slider">Maximum depth</label><output id="depth-output"></output></div><input id="depth-slider" type="range" min="${depthExtent[0]}" max="${depthExtent[1]}" step="0.1" value="${maxDepth}"><div class="range-ends"><span>${depthExtent[0].toFixed(1)}%</span><span>${depthExtent[1].toFixed(1)}%</span></div></div><div class="control-group"><div class="control-title"><label for="table-slider">Maximum table</label><output id="table-output"></output></div><input id="table-slider" type="range" min="${tableExtent[0]}" max="${tableExtent[1]}" step="0.1" value="${maxTable}"><div class="range-ends"><span>${tableExtent[0].toFixed(1)}%</span><span>${tableExtent[1].toFixed(1)}%</span></div></div></div>`;
    const update = () => {
      maxDepth = +document.querySelector('#depth-slider').value;
      maxTable = +document.querySelector('#table-slider').value;
      document.querySelector('#depth-output').textContent = `${maxDepth.toFixed(1)}%`;
      document.querySelector('#table-output').textContent = `${maxTable.toFixed(1)}%`;
      render();
    };
    controls.querySelectorAll('input').forEach(input => input.addEventListener('input', update));
    update();
  } else if (mode === 'brush') {
    controls.innerHTML = '<div class="histogram-heading"><strong>Depth distribution (%)</strong><span id="brush-value">ALL DEPTHS</span></div><svg class="histogram" aria-label="Brush to filter by depth percentage"></svg>';
    const histWidth = controls.clientWidth - 56;
    const histHeight = 110;
    const histogram = d3.select('.histogram').attr('viewBox', `0 0 ${histWidth} ${histHeight}`);
    const histogramX = d3.scaleLinear().domain(depthExtent).range([0, histWidth]);
    const bins = d3.bin().domain(histogramX.domain()).thresholds(50).value(point => point.depth)(data);
    const histogramY = d3.scaleLinear().domain([0, d3.max(bins, bin => bin.length)]).range([80, 4]);
    histogram.selectAll('rect.bar').data(bins).join('rect').attr('class', 'bar').attr('x', bin => histogramX(bin.x0) + 1).attr('width', bin => Math.max(0, histogramX(bin.x1) - histogramX(bin.x0) - 2)).attr('y', bin => histogramY(bin.length)).attr('height', bin => 80 - histogramY(bin.length)).attr('fill', '#a8c3a9');
    histogram.append('g').attr('transform', 'translate(0,80)').call(d3.axisBottom(histogramX).ticks(5).tickSizeOuter(0));
    const brush = d3.brushX().extent([[0, 0], [histWidth, 80]]).on('brush end', event => {
      brushRange = event.selection ? event.selection.map(histogramX.invert) : null;
      document.querySelector('#brush-value').textContent = brushRange ? `${brushRange[0].toFixed(1)} – ${brushRange[1].toFixed(1)}%` : 'ALL DEPTHS';
      render();
    });
    const brushGroup = histogram.append('g').call(brush);
    if (brushRange) brushGroup.call(brush.move, brushRange.map(histogramX));
  } else if (mode === 'density') {
    controls.innerHTML = `<div class="control-row"><div class="density-legend"><span>LOWER DENSITY</span><span class="density-ramp"></span><span>HIGHER DENSITY</span></div><div class="control-group"><div class="control-title"><label for="bandwidth">Smoothing</label><output id="bandwidth-output">${densityBandwidth}px</output></div><input id="bandwidth" type="range" min="8" max="60" step="1" value="${densityBandwidth}"></div></div>`;
    document.querySelector('#bandwidth').addEventListener('input', event => { densityBandwidth = +event.target.value; document.querySelector('#bandwidth-output').textContent = `${densityBandwidth}px`; scheduleRender(); });
  }
}

document.querySelectorAll('.technique').forEach(button => button.addEventListener('click', () => {
  mode = button.dataset.mode;
  lens = null;
  transform = d3.zoomIdentity;
  document.querySelectorAll('.technique').forEach(item => item.classList.toggle('active', item === button));
  document.querySelector('#mode-index').textContent = modes[mode].index;
  document.querySelector('#mode-title').textContent = modes[mode].title;
  document.querySelector('#chart-hint').textContent = modes[mode].hint;
  if (data.length) { configureInteraction(); renderControls(); render(); }
}));

document.querySelector('#reset').addEventListener('click', () => {
  if (data.length) { maxDepth = depthExtent[1]; maxTable = tableExtent[1]; }
  brushRange = null; densityBandwidth = 24; lens = null;
  transform = d3.zoomIdentity;
  if (data.length) { configureInteraction(); renderControls(); render(); }
});

d3.csv(DATA_URL, row => ({ carat: +row.carat, price: +row.price, depth: +row.depth, table: +row.table })).then(rows => {
  data = rows.filter(point => Number.isFinite(point.carat) && Number.isFinite(point.price) && Number.isFinite(point.depth) && Number.isFinite(point.table));
  if (!data.length) throw new Error('No valid observations');
  depthExtent = d3.extent(data, point => point.depth);
  tableExtent = d3.extent(data, point => point.table);
  maxDepth = depthExtent[1];
  maxTable = tableExtent[1];
  labelCandidates = d3.shuffle(data.slice());
  message.textContent = '';
  document.querySelector('#total-count').textContent = `of ${d3.format(',')(data.length)} total`;
  setupChart();
  new ResizeObserver(() => { if (data.length) setupChart(); }).observe(area);
}).catch(() => { message.textContent = 'Could not load the dataset. Check your internet connection and reload.'; });