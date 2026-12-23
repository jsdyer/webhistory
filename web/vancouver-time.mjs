const HOUR = 3600000;
const LOCAL = 'America/Vancouver';
const fmt = count => count.toLocaleString('en-CA');
const share = (count, total) => (100*count/total).toFixed(1)+'%';

// This fixed edition has a continuous sequence of hourly observations.
// Do not silently fill a gap or compress two non-adjacent hours together.
export function hourlySeries(data) {
  const hours = Object.entries(data.responsesAndRevisitsByHourUTC)
    .sort(([a],[b]) => a.localeCompare(b))
    .map(([utc,count]) => ({utc, count, ms:Date.parse(utc+':00:00Z')}));
  const sums = [0];
  for (const [i,h] of hours.entries()) {
    if (!Number.isFinite(h.ms) || new Date(h.ms).toISOString().slice(0,13)!==h.utc ||
        (i && h.ms-hours[i-1].ms!==HOUR) || !Number.isSafeInteger(h.count) || h.count < 0)
      throw new Error('Missing or invalid hourly observation');
    sums.push(sums[i]+h.count);
  }
  const total = sums.at(-1);
  if (!total || data.responsesAndRevisitsWithoutHour !== 0 ||
      total !== data.recordTypes.response+data.recordTypes.revisit)
    throw new Error('Check hourly response and revisit totals');
  return {hours, sums, total};
}

export function peakWindow({hours,sums}, size) {
  if (!Number.isInteger(size) || size < 1 || size>hours.length) throw new RangeError('Invalid hour range');
  let first = 0;
  for (let i=1; i<=hours.length-size; i++) {
    if (sums[i+size]-sums[i] > sums[first+size]-sums[first]) first = i;
  }
  return {first, count:sums[first+size]-sums[first]};
}

function clock(zone) {
  const date = new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'numeric',month:'short'});
  const time = new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  return ms => ({day:date.format(ms),time:time.format(ms)});
}

export function hourlyCSV({hours}) {
  const local = clock(LOCAL);
  const rows = hours.map(({utc,ms,count}) => {
    const {day,time} = local(ms);
    return [utc+':00:00Z',day+' '+utc.slice(0,4)+' '+time,count].join(',');
  });
  return ['start_utc,start_vancouver,responses_and_revisits',...rows,''].join('\r\n');
}

function element(tag, cls, label) {
  const node = document.createElement(tag);
  node.className = 'vt-'+cls;
  if (label !== undefined) node.textContent = label;
  return node;
}

function button(label, cls, action) {
  const b = element('button',cls,label);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}

function options(label, entries, change) {
  const group = element('div','choices');
  group.setAttribute('role','group');
  group.setAttribute('aria-label',label);
  for (const [value,text] of entries) {
    const b = button(text,'option',() => change(value));
    b.dataset.value = value;
    if (typeof value === 'number') b.setAttribute('aria-label',value===1?'1 hour':value+' hours');
    group.append(b);
  }
  return group;
}

function select(group, active) {
  for (const child of group.children) {
    child.setAttribute('aria-pressed',String(child.dataset.value===String(active)));
  }
}

function dailyTotals(data) {
  const region = element('div','daily');
  const title = element('h4','daily-heading','All record types by UTC day');
  title.append(element('span','overall',fmt(data.totalRecords)+' records'));
  const list = element('dl','days');
  const utc = clock('UTC');
  for (const [day,count] of Object.entries(data.recordsByDayUTC).sort()) {
    const item = element('div','day');
    item.append(element('dt','day-name',utc(Date.parse(day)).day), element('dd','day-total',fmt(count)));
    list.append(item);
  }
  region.append(title,list,element('p','note','These daily counts also include requests, metadata and file information. They stay in UTC when you switch clocks.'));
  return region;
}

export function renderTime(container, data) {
  const series = hourlySeries(data);
  const {hours,sums,total} = series;
  const count = hours.length;
  let zone = LOCAL, size = Math.min(12,count), peak = peakWindow(series,size), start = peak.first;
  const panel = element('div','panel');
  const head = element('div','head');
  const zones = options('Chart time zone',[[LOCAL,'Vancouver'],['UTC','UTC']],value => {
    zone = value;
    drawClock();
    update(start);
  });
  head.append(element('h3','title','When was the crawl busiest?'),zones);
  const story = element('p','story');
  const top = element('div','top');
  const windows = options('Selected time span',[1,6,12].filter(n => n<=count).map(n => [n,n+' h']),value => {
    size = value;
    peak = peakWindow(series,size);
    update(peak.first);
  });
  const units = element('span','units');
  top.append(units,windows);
  const graph = element('div','graph');
  graph.setAttribute('aria-hidden','true');
  const highest = Math.max(...hours.map(h=>h.count));
  const step = Math.ceil(highest/4000)*1000;
  const scale = Math.ceil(highest/step)*step;
  for(let n=0; n<=scale; n+=step) {
    const line = element('span','tick');
    line.style.bottom = (100*n/scale)+'%';
    line.append(element('span','tick-text',fmt(n)));
    graph.append(line);
  }
  const band = element('div','band');
  const bars = element('div','bars');
  const calendar = element('div','calendar');
  graph.append(band,bars,calendar);
  for (const h of hours) {
    const bar = element('i','bar');
    bar.style.height = (100*h.count/scale)+'%';
    if (h.count) bar.style.minHeight = '1px';
    bars.append(bar);
  }
  const result = element('div','result');
  result.setAttribute('role','status');
  result.setAttribute('aria-atomic','true');
  const seek = element('div','seek');
  const previous = button('←','prev',()=>update(start-1));
  const next = button('→','next',()=>update(start+1));
  previous.setAttribute('aria-label','Move back one hour');
  next.setAttribute('aria-label','Move ahead one hour');
  const slider = element('input','slider');
  slider.type='range';
  slider.min=0;
  slider.step=1;
  slider.setAttribute('aria-label','Start of selected period');
  slider.addEventListener('input',()=>update(Number(slider.value)));
  const reset = button('Busiest','peak',()=>update(peak.first));
  seek.append(previous,slider,next,reset);
  const hint = element('p','hint','Tap the chart or move the slider to explore. Switch time spans to jump to each peak.');
  const links = element('div','links');
  const download = element('a','csv','All hours (CSV) ↓');
  download.download='vancouver-'+data.job+'-hours.csv';
  download.href='data:text/csv;charset=utf-8,'+encodeURIComponent(hourlyCSV(series));
  const evidence = element('a','evidence','Crawl totals (JSON)');
  evidence.href='./vancouver-crawl.json';
  links.append(download,evidence);
  panel.append(head,story,top,graph,result,seek,hint,dailyTotals(data),links);
  container.replaceChildren(panel);

  let stamp, zoneName;
  function interval(index, n) {
    const a = stamp(hours[index].ms);
    const b = stamp(hours[index].ms+n*HOUR);
    return a.day+' '+a.time+' – '+(b.day===a.day?'':b.day+' ')+b.time+' '+zoneName;
  }

  function drawClock() {
    stamp = clock(zone);
    zoneName = zone===LOCAL ? 'PST' : 'UTC';
    select(zones,zone);
    units.textContent = 'Responses + revisits per hour · Jan 2019 · '+zoneName;
    const groups = new Map();
    for (const [i,h] of hours.entries()) {
      const {day} = stamp(h.ms);
      groups.set(day,(groups.get(day)||0)+1);
      bars.children[i].title = interval(i,1)+' · '+fmt(h.count);
    }
    calendar.replaceChildren();
    for (const [day,n] of groups) {
      const label = element('span','date',day);
      label.style.flexGrow=n;
      calendar.append(label);
    }
  }

  function update(index) {
    start = Math.max(0,Math.min(index,count-size));
    const sum = sums[start+size]-sums[start];
    const span = interval(start,size);
    const a = stamp(hours[peak.first].ms);
    const b = stamp(hours[peak.first].ms+size*HOUR);
    const phrase = size===1?'hour':size+' hours';
    story.replaceChildren(
      element('strong','highlight','The busiest '+phrase+' accounted for '+share(peak.count,total)+' of the crawl’s responses and revisits. '),
      'The crawler logged '+fmt(peak.count)+' of '+fmt(total)+' from '+a.time+' on '+a.day+' to '+b.time+' on '+b.day+' '+zoneName+'.'
    );
    select(windows,size);
    slider.max=count-size;
    slider.value=start;
    slider.setAttribute('aria-valuetext',span+', '+fmt(sum)+' responses and revisits');
    previous.disabled=start===0;
    next.disabled=start===count-size;
    reset.disabled=start===peak.first;
    band.style.left=(100*start/count)+'%';
    band.style.width=(100*size/count)+'%';
    for(let i=0; i<count; i++) bars.children[i].classList.toggle('vt-selected',i>=start && i<start+size);
    result.replaceChildren(element('span','span',span),element('strong','value',fmt(sum)+' · '+share(sum,total)));
  }
  graph.addEventListener('click',e => {
    const rect = graph.getBoundingClientRect();
    const selected = Math.floor((e.clientX-rect.left)*count/rect.width);
    update(selected-Math.floor(size/2));
  });
  drawClock();
  update(start);
}
