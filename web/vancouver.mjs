import counts from './vancouver.json' with {type:'json'};
import {summarize, share, windowCounts, exportView} from './vancouver-model.mjs';

const summary = summarize(counts);
const {dates, years, records, total, allRecords, leading, leadingCount} = summary;
const $ = id => document.getElementById(id);
const before2019 = windowCounts(summary,'2019').outside;
const fmt = n => n.toLocaleString('en-CA');
const dateFormat = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'long',timeZone:'UTC'});
const day = date => dateFormat.format(new Date(date));
const label = date => day(date)+' '+date.slice(0,4);
const make = (tag, text) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  return el;
};

function selectWindow(first) {
  const {inside,outside,percent} = windowCounts(summary,first);
  const styles = first <= '2018', image = first <= '2017';
  $('v-page').classList.toggle('styled',styles);
  $('v-image').hidden = !image;
  $('v-missing').hidden = image;
  $('v-css').classList.toggle('missing',!styles);
  $('v-art').classList.toggle('missing',!image);
  $('v-description').textContent = 'The fictional page shows ' +
    (image ? 'text, styles and image.' : styles ? 'styled text without the image.' : 'plain text only.');
  $('v-percent').textContent = inside === total ? '100%' : percent;
  $('v-count').textContent = fmt(inside)+' of '+fmt(total)+' Vancouver revisits point to the selected years.';
  $('v-meter').replaceChildren(...years.map(([year,n]) => {
    const bar = make('i');
    bar.style.flexGrow = n;
    bar.classList.toggle('outside',year < first);
    return bar;
  }));
  $('v-outside').textContent = outside
    ? fmt(outside)+' refer to earlier years outside your selection.'
    : fmt(before2019)+' of those revisits ('+share(before2019,total)+') point back to 2017 or 2018.';
  for (const b of $('v-years').children) b.setAttribute('aria-pressed',String(b.dataset.start===first));
}

function barList(rows, denominator, byDate=false) {
  const list = make('ul');
  for (const [key,n] of rows) {
    const item = make('li');
    const track = make('span');
    const bar = make('i');
    const value = make('strong',fmt(n));
    if (byDate && leading.some(([date]) => date === key)) item.className = 'peak';
    bar.style.width = (100*n/denominator)+'%';
    track.setAttribute('aria-hidden','true');
    track.append(bar);
    item.append(byDate ? day(key) : key,track,value);
    list.append(item);
  }
  return list;
}

function render(mode) {
  const plot = $('v-plot');
  if (mode === 'dates') {
    const grid = make('div');
    grid.className = 'v-calendar';
    for (const [year,sum] of years) {
      const group = make('div');
      const heading = make('h4',year);
      heading.append(make('span',fmt(sum)+' revisits'));
      group.append(heading,barList(dates.filter(([date]) => date.startsWith(year)),total,true));
      grid.append(group);
    }
    const [a,b] = leading;
    const intro = make('p');
    intro.append(make('strong','Two of the '+dates.length+' dates account for '+share(leadingCount,total)+' of revisits. '),
      fmt(a[1])+' point to '+label(a[0])+' and '+fmt(b[1])+' to '+label(b[0])+'. That’s '+fmt(leadingCount)+' of '+fmt(total)+' in all.');
    intro.append(' Each bar shows a share of all revisits.');
    plot.replaceChildren(intro,grid);
  } else if (mode === 'years') {
    plot.replaceChildren(make('p',fmt(before2019)+' of '+fmt(total)+' revisits ('+share(before2019,total)+') refer to dates before 2019. Each bar shows a share of all revisits.'),barList(years,total));
  } else {
    const definitions = {
      request: 'What the crawler asked the server for.',
      metadata: 'Extra information about a capture, such as the links found on a page.',
      response: 'What the server sent back, which can include an error message.',
      revisit: 'A reference to an earlier capture.',
      warcinfo: 'Information about the archive file itself.'
    };
    const list = barList(records,allRecords);
    for (const [i,[key]] of records.entries()) {
      if (definitions[key]) list.children[i].append(make('small',definitions[key]));
    }
    plot.replaceChildren(make('p',fmt(allRecords)+' records in one file. A single request can leave several records. Each bar shows a share of all records.'),list);
  }
  for (const b of $('v-controls').children) b.setAttribute('aria-pressed',String(b.dataset.set===mode));
  const csv = $('v-csv');
  csv.href = 'data:text/csv;charset=utf-8,'+encodeURIComponent(exportView(summary,mode));
  csv.download = 'vancouver-'+counts.job+'-'+String(counts.segment).padStart(5,'0')+'-'+mode+'.csv';
}

for (const b of $('v-years').children) b.onclick = () => selectWindow(b.dataset.start);
for (const b of $('v-controls').children) b.onclick = () => render(b.dataset.set);
selectWindow('2017');
render('dates');
$('v-fallback').hidden = true;
$('v-interactive').hidden = false;
