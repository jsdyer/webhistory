import crawl from './vancouver-crawl.json' with {type:'json'};
import original from './vancouver.json' with {type:'json'};
import {summarize, share, windowCounts, exportView} from './vancouver-model.mjs?v=3';
import {renderFiles} from './vancouver-files.mjs';
import {renderTime} from './vancouver-time.mjs';
import {renderFormats} from './vancouver-formats.mjs';

const full = summarize(crawl);
const sample = summarize(original);
const {total,years} = full;
const $ = id => document.getElementById(id);
const before2019 = windowCounts(full,'2019').outside;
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
  const {inside,outside,percent} = windowCounts(full,first);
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

function barList(rows, denominator, highlights=[]) {
  const list = make('ul');
  for (const [key,n] of rows) {
    const item = make('li');
    const track = make('span');
    const bar = make('i');
    const value = make('strong',fmt(n));
    if (highlights.some(([date]) => date === key)) item.className = 'peak';
    bar.style.width = (100*n/denominator)+'%';
    track.setAttribute('aria-hidden','true');
    track.append(bar);
    item.append(highlights.length ? day(key) : key,track,value);
    list.append(item);
  }
  return list;
}

function render(mode) {
  const plot = $('v-plot');
  const isSample = $('v-scope').value === 'sample';
  const summary = isSample ? sample : full;
  const {dates,years,ages,records,total,allRecords,leading,leadingCount} = summary;
  const earlier = windowCounts(summary,'2019').outside;
  $('v-controls').querySelector('[data-set="ages"]').hidden = isSample;
  if (isSample && mode==='ages') mode='dates';
  const chartTitle = $('v-replay').querySelector('.v-heading h3');
  chartTitle.textContent = mode==='records' ? 'What is in a WARC file?' : 'Where do the revisits point?';
  const scope = isSample ? 'File 01' : 'All '+crawl.fileCount+' files';
  $('v-compare').textContent = scope+' · '+fmt(total)+' revisits across '+dates.length+' reference dates (UTC). '+
    'The share pointing to 2017 or 2018 rises from '+share(windowCounts(sample,'2019').outside,sample.total)+
    ' in file 01 to '+share(before2019,full.total)+' in the full crawl.';
  if (mode === 'dates') {
    const grid = make('div');
    grid.className = 'v-calendar';
    for (const [year,sum] of years) {
      const group = make('div');
      const heading = make('h4',year);
      heading.append(make('span',fmt(sum)+' revisits'));
      group.append(heading,barList(dates.filter(([date]) => date.startsWith(year)),total,leading));
      grid.append(group);
    }
    const [a,b] = leading;
    const intro = make('p');
    intro.append(make('strong','Two of the '+dates.length+' dates account for '+share(leadingCount,total)+' of revisits. '),
      fmt(a[1])+' point to '+label(a[0])+' and '+fmt(b[1])+' to '+label(b[0])+'. That’s '+fmt(leadingCount)+' of '+fmt(total)+' in all.');
    intro.append(' Each bar shows a share of all revisits.');
    plot.replaceChildren(intro,grid);
  } else if (mode === 'years') {
    plot.replaceChildren(make('p',fmt(earlier)+' of '+fmt(total)+' revisits ('+share(earlier,total)+') refer to dates before 2019. Each bar shows a share of all revisits.'),barList(years,total));
  } else if (mode === 'ages') {
    const rows = ages.map(([key,n]) => [key==='sameDay' ? 'Same day' : key.replace('-','–')+' days',n]);
    const list = barList(rows,total);
    list.className = 'v-ages';
    plot.replaceChildren(make('p',fmt(crawl.revisitAgeDays['366+'])+' revisits point back at least 366 days. '+
      'Each bar shows a share of all revisits, using the difference between UTC calendar dates.'),list);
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
    plot.replaceChildren(make('p',scope+' · '+fmt(allRecords)+' records. A single request can leave several records. Each bar shows a share of all records.'),list);
  }
  for (const b of $('v-controls').children) b.setAttribute('aria-pressed',String(b.dataset.set===mode));
  const csv = $('v-csv');
  csv.href = 'data:text/csv;charset=utf-8,'+encodeURIComponent(exportView(summary,mode));
  csv.download = 'vancouver-'+crawl.job+'-'+(isSample?'file-01':'all')+'-'+mode+'.csv';
}

for (const [n,label] of [[crawl.fileCount,'WARC files'],[crawl.totalRecords,'Archive records'],
                         [crawl.distinctHttpTargets,'Distinct web addresses'],[full.total,'Revisits']]) {
  const cell = make('div');
  cell.append(make('dt',label),make('dd',fmt(n)));
  $('v-totals').append(cell);
}
const overlap = crawl.revisitResponseDigestOverlap;
$('v-overlap').textContent = 'Of '+fmt(total)+' revisits, '+fmt(overlap.sameFileIncludingBoth)+
  ' have a matching response fingerprint in the same file, '+fmt(overlap.otherFilesOnly)+
  ' have one only in another file and '+fmt(overlap.noMatchingResponse)+' have no matching response fingerprint in this delivery.';

for (const b of $('v-years').children) b.onclick = () => selectWindow(b.dataset.start);
for (const b of $('v-controls').children) b.onclick = () => render(b.dataset.set);
$('v-scope').onchange = () => render($('v-controls').querySelector('[aria-pressed=true]').dataset.set);
selectWindow('2017');
render('dates');

// A view link opens the corresponding section even while the HTTP Archive chart above loads.
const panels = new Map([['replay',null],['timeline',renderTime],['files',renderFiles],['formats',renderFormats]]);
function showView(view, changeAddress=false) {
  if (!panels.has(view)) view='replay';
  for (const button of $('v-views').children) {
    const selected = view === button.dataset.view;
    button.setAttribute('aria-pressed',String(selected));
    $(button.getAttribute('aria-controls')).hidden = !selected;
  }
  const container = $('v-'+view);
  if (!container.childElementCount) panels.get(view)(container,crawl);
  const link = new URL(location.pathname,location.origin);
  if (view !== 'replay') link.searchParams.set('view',view);
  link.hash = 'vancouver';
  $('v-link').href=link.href;
  if (changeAddress) history.replaceState(null,'',link);
}
for (const button of $('v-views').children) button.onclick = () => showView(button.dataset.view,true);
let reset;
$('v-link').onclick = async event => {
  event.preventDefault();
  clearTimeout(reset);
  const link = $('v-link');
  try {
    await navigator.clipboard.writeText(link.href);
    link.textContent='Link copied';
  } catch {
    history.replaceState(null,'',link.href);
    link.textContent='Copy from address bar';
  }
  $('v-copied').textContent = link.textContent;
  reset = setTimeout(()=>{link.textContent='Copy view link';$('v-copied').textContent='';},3000);
};
$('v-fallback').hidden = true;
$('v-interactive').hidden = false;
showView(new URLSearchParams(location.search).get('view'));
