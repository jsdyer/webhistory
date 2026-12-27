import { mountButtonGame } from './button-game.mjs';
import { buildIndex, comparison, example, exportComparison, firstUse, fragment, nearest, parseLink, status, selectedMonth, snapshot, exportSnapshot, changes } from './model.mjs';

const $ = s => document.querySelector(s);
const names = {standard:'Standard', prefixed:'Prefixed', disabled:'Prefix off', absent:'No support'};
const localDate = date => new Date(date + 'T00:00:00Z').toLocaleDateString('en-CA', {timeZone:'UTC', day:'numeric', month:'short', year:'numeric'});
const shortName = r => (r.family === 'ie' ? 'IE' : r.name) + ' ' + r.version;
function element(type, text, className) {
  const el = document.createElement(type);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function anchor(text, url) {
  const a = element('a', text);
  a.href = url;
  return a;
}
function button(text, run, className) {
  const b = element('button', text, className);
  b.type = 'button';
  b.addEventListener('click', run);
  return b;
}

function download(csv, filename) {
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link = anchor('Download', url);
  link.download = 'browser-wars-' + filename + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function copyView(view, statusId, linkId) {
  const url = new URL(fragment(view), location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    $(statusId).textContent = 'Link copied.';
  } catch {
    const el = $(linkId);
    el.hidden = false;
    el.value = url;
    el.select();
    $(statusId).textContent = 'Copy the selected link.';
  }
}

function openLab(data) {
  const db = buildIndex(data);
  const github = 'https://github.com/mdn/browser-compat-data/blob/v' + db.version + '/';
  const propertyURL = prop => github + 'css/properties/' + prop + '.json';
  const dateURL = browser => github + 'browsers/' + browser + '.json';
  let state = parseLink(db, location.hash);
  const panels = {};
  function update(next, scroll = false) {
    state = {...state, view:undefined, ...next};
    history.replaceState(null, '', fragment(state));
    render();
    if (scroll) {
      $('#effect').focus({preventScroll:true});
      $('#studio').scrollIntoView({block:'start'});
    }
  }
  for (const row of db.examples) {
    $('#examples').append(button(row[0], () => update({...example(row),month:undefined})));
  }
  const jump = button('Time machine ↓', () => {
    update({view:'history', month:selectedMonth(db,state)});
    showHistory();
  }, 'time-jump');
  $('#examples').append(jump);
  for (const [key, f] of Object.entries(db.features)) {
    for (const select of ['#effect','#track-effect']) $(select).add(new Option(f.label + ' · ' + key, key));
  }
  $('#effect').onchange = e => update({feature:e.target.value});
  $('#prefix').onchange = e => update({prefix:e.target.checked});
  $('#swap').onclick = () => update({left:state.right, right:state.left});
  $('#copy').onclick = () => copyView({...state, view:undefined}, '#copy-status','#link');
  $('#export').onclick = () => download(exportComparison(db,state),state.left + '-vs-' + state.right);

  // Changing the date leaves the illustrated pair pinned until a visitor
  // explicitly places a release in the left or right window.
  function showHistory() {
    $('#month').focus({preventScroll:true});
    $('#history').scrollIntoView({block:'start'});
  }
  function editSnapshot(next) {
    update({month:selectedMonth(db,state), view:'history', ...next});
  }
  const prettyMonth = month => new Date(month + '-01T00:00:00Z').toLocaleDateString('en-CA', {month:'long', year:'numeric', timeZone:'UTC'});
  const firstMonth = db.months[0], lastMonth = db.months.at(-1);
  $('#scrub').max = db.months.length - 1;
  $('#first-year').textContent = firstMonth.slice(0,4);
  $('#last-year').textContent = lastMonth.slice(0,4);
  for (const year of new Set(db.months.map(m=>m.slice(0,4)))) $('#year').add(new Option(year,year));
  $('#month').onchange = e => editSnapshot({month:e.target.value});
  $('#year').onchange = e => {
    const month = e.target.value + selectedMonth(db,state).slice(4);
    editSnapshot({month:month < firstMonth ? firstMonth : month > lastMonth ? lastMonth : month});
  };
  $('#scrub').oninput = e => {
    state = {...state, month:db.months[Number(e.target.value)], view:'history'};
    renderHistory();
    $('#copy-status').textContent = '';
    $('#link').hidden = true;
  };
  // Avoid flooding browser history during a drag.
  $('#scrub').onchange = () => history.replaceState(null, '', fragment(state));
  $('#track-effect').onchange = e => editSnapshot({feature:e.target.value});
  $('#track-prefix').onchange = e => editSnapshot({prefix:e.target.checked});
  $('#copy-month').onclick = () => copyView({...state, month:selectedMonth(db,state), view:'history'}, '#month-status','#month-link');
  $('#save-month').onclick = () => download(exportSnapshot(db,state),selectedMonth(db,state));
  $('#see-pair').onclick = () => update({},true);
  const launches = new Map();
  for (const release of db.chronological) {
    if (launches.has(release.family)) continue;
    launches.set(release.family,release);
    const month = release.date.slice(0,7);
    const b = button(shortName(release), () => editSnapshot({month}));
    b.dataset.month = month;
    b.title = prettyMonth(month);
    $('#landmarks').append(b);
  }
  for (const side of ['left','right']) {
    const view = $('#window').content.firstElementChild.cloneNode(true);
    view.id = side;
    const family = view.querySelector('.family'), versions = view.querySelector('.version');
    for (const [id, browser] of Object.entries(db.browsers)) family.add(new Option(id === 'ie' ? 'IE' : browser.name,id));
    family.setAttribute('aria-label', side + ' browser');
    versions.setAttribute('aria-label', side + ' release');
    family.onchange = () => update({[side]:nearest(db,family.value,state[side]).id});
    versions.onchange = () => update({[side]:versions.value});
    $('#pair').append(view);
    panels[side] = view;
  }
  const reversal = db.examples.find(row=>row[1]==='opera-12.1' && row[2]==='opera-15' && row[3]==='transform');
  if (reversal) {
    $('#opera-link').href = fragment({...example(reversal), month:db.releases.get(reversal[2]).date.slice(0,7), view:'history'});
    $('#reversal').hidden = false;
  }
  const dates = [...db.releases.values()].map(v=>v.date).sort();
  $('#edition').textContent = 'MDN Browser Compatibility Data v' + db.version + ' · ' + localDate(db.edition) + '. This edition covers ' + db.releases.size + ' desktop releases (' + dates[0].slice(0,4) + '–' + dates.at(-1).slice(0,4) + ') and ' + Object.keys(db.features).length + ' selected CSS properties. Switching browsers picks the nearest release date in that family.';
  function renderWindow(side) {
    const node = sel => panels[side].querySelector(sel);
    const {feature, prefix} = state;
    const {name, version, family, id, date} = db.releases.get(state[side]);
    const {on, rule, kind} = status(db,id,feature,prefix);
    const label = name + ' ' + version;
    panels[side].setAttribute('aria-label',label);
    node('.window-title').textContent = label;
    node('.family').value = family;
    const select = node('.version');
    if (select.dataset.family !== family) {
      select.replaceChildren();
      for (const v of db.families.get(family)) select.add(new Option(v.version + ' · ' + v.date.slice(0,4),v.id));
      select.dataset.family = family;
    }
    select.value = id;
    const sample = node('.sticker');
    sample.removeAttribute('style');
    sample.classList.toggle('underline',feature.startsWith('text-decor') || feature === 'text-underline-offset');
    sample.classList.toggle('halo',feature === 'outline-style');
    sample.classList.toggle('ring',feature === 'outline-offset');
    const {value} = db.features[feature];
    if (on) sample.style.setProperty(feature,value);
    const mini = $('.mini-' + side);
    const icon = element('div','','chip');
    icon.append(sample.cloneNode(true));
    mini.replaceChildren(element('b',shortName(db.releases.get(id))),icon);
    node('.state').className = 'state ' + kind;
    node('.state').textContent = names[kind];
    node('.date').textContent = localDate(date);
    node('.date').href = dateURL(family);
    node('.date').title = 'MDN release dates for ' + name;
    node('code').textContent = (on ? rule.prefix : '') + feature + ': ' + value + ';';
    const first = firstUse(db, family, feature, prefix);
    if (on) node('p').textContent = 'Applied. This spelling starts in ' + name + ' ' + rule.from + (rule.until ? ' and is removed in ' + rule.until : '') + '.';
    else if (rule) node('p').textContent = 'Ignored. Enable prefixes to try ' + rule.prefix + feature + '.';
    else if (!first) node('p').textContent = 'Ignored. No matching support recorded in this family.';
    else if (first.date > date) node('p').textContent = 'Ignored. Support starts in ' + shortName(first) + ' with these settings.';
    else node('p').textContent = 'Ignored. The selected version lacks support despite an earlier match.';
  }

  let changeKey, events;
  function renderChanges(month) {
    const key = state.feature + '/' + state.prefix;
    if (key !== changeKey) {
      changeKey = key;
      events = changes(db,state.feature,state.prefix);
    }
    const previous = events.filter(e=>e.month < month).at(-1);
    const next = events.find(e=>e.month > month);
    for (const [id,event] of [['#earlier',previous],['#later',next]]) {
      const control = $(id);
      control.disabled = !event;
      control.title = event ? prettyMonth(event.month) : 'No more changes in this direction';
      control.onclick = event ? () => editSnapshot({month:event.month}) : null;
    }
    const current = events.find(e=>e.month===month);
    $('#movement').hidden = !current;
    $('#movement').replaceChildren();
    for (const {release,before,after} of current?.transitions || []) {
      const transition = element('span','', 'transition');
      transition.append(anchor(shortName(release),dateURL(release.family)),
        document.createTextNode(' · ' + (before ? names[before] : 'First record') + ' → ' + names[after]));
      $('#movement').append(transition);
    }
  }

  // The quiz and MDN lab remain usable if the optional HTTP Archive edition fails.
  const line = new URLSearchParams(location.hash.slice(1)).get('kbps');
  let showCrawl = () => {};
  let showGames = () => {};
  async function loadGames() {
    const [{arcadeYear}, index] = await Promise.all([
      import('../game-years.mjs'), fetch('../game-years.json').then(r => r.json())
    ]);
    showGames = month => {
      const year = month.slice(0,4);
      const row = arcadeYear(index, year);
      $('#games-year').hidden = !row;
      if (!row) return;
      const jump = $('#games-link');
      jump.href = '../'+row.href;
      jump.textContent = 'Flashpoint arcade entries dated '+year+' · '+
          row.Flash.toLocaleString('en-CA')+' Flash, '+row.HTML5.toLocaleString('en-CA')+' HTML5 →';
    };
    showGames(selectedMonth(db, state));
  }
  const card = $('#crawl-card');
  async function loadCrawls() {
    loadGames().catch(() => { $('#games-year').hidden = true; });
    const [{pageMonth}, data] = await Promise.all([
      import('../eras.mjs'), fetch('../data.json').then(r => r.json())
    ]);
    showCrawl = month => {
      const view = pageMonth(data.metrics.bytesTotal, month, line, state.feature);
      if (!view) return;
      const jump = $('#crawl-link');
      jump.href = view.href || '../';
      const detail = $('#crawl-stats');
      if (view.date) {
        detail.textContent = 'Median desktop page on '+localDate(view.date)+' · '+view.kb.toLocaleString('en-CA')+
          ' KB. At '+view.speed+' kb/s, the transfer alone would take '+view.time+'.';
        jump.textContent = view.date === view.last ? 'Compare with the first crawl →' : 'Compare with the latest crawl →';
      } else {
        detail.textContent = 'No desktop page size for '+prettyMonth(month)+'. The saved HTTP Archive crawls run from '+
          prettyMonth(view.first.slice(0,7))+' to '+prettyMonth(view.last.slice(0,7))+'.';
        jump.textContent = 'Explore the saved crawls in Web History →';
      }
      card.hidden = false;
    };
    showCrawl(selectedMonth(db, state));
  }
  // Load page weights only when the time machine comes into view.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      loadCrawls().catch(() => { card.hidden = true; });
    });
    observer.observe($('#history'));
  } else loadCrawls().catch(() => { card.hidden = true; });

  function renderHistory() {
    const {month, through, properties, rows, available, supported} = snapshot(db,state);
    showCrawl(month);
    showGames(month);
    renderChanges(month);
    $('#month-status').textContent = '';
    $('#month-link').hidden = true;
    const year = month.slice(0,4);
    const selector = $('#month');
    if (selector.dataset.year !== year) {
      selector.replaceChildren();
      for (const m of db.months.filter(m=>m.startsWith(year))) {
        selector.add(new Option(prettyMonth(m).split(' ')[0],m));
      }
      selector.dataset.year = year;
    }
    selector.value = month;
    $('#year').value = year;
    $('#scrub').value = db.months.indexOf(month);
    $('#scrub').setAttribute('aria-valuetext',prettyMonth(month));
    $('#track-effect').value = state.feature;
    $('#track-prefix').checked = state.prefix;
    for (const b of document.querySelectorAll('#landmarks button')) b.setAttribute('aria-pressed',String(b.dataset.month === month));
    $('#snapshot-tally').replaceChildren(
      element('strong',localDate(through) + ' · ' + supported + ' of ' + available),
      document.createTextNode(' with support for '),
      anchor(state.feature, propertyURL(state.feature)),
      document.createTextNode(state.prefix ? ' (prefixes allowed).' : ' (standard only).')
    );
    const standings = $('#standings');
    const focused = document.activeElement?.dataset.slot;
    standings.replaceChildren();
    const head = element('div','','standing labels');
    for (const label of ['Last release by date','All ' + properties + ' properties',state.feature,'Load in window']) head.append(element('span',label));
    standings.append(head);
    for (const {family, release, results, counts, total} of rows) {
      const line = element('div','','standing');
      const info = element('div','','release');
      if (!release) {
        const first = launches.get(family);
        info.append(element('b',db.browsers[family].name));
        line.classList.add('later');
        line.append(info,anchor('First record · ' + localDate(first.date),dateURL(family)));
        standings.append(line);
        continue;
      }
      info.append(element('b',shortName(release)),anchor(localDate(release.date), dateURL(family)));
      const meter = element('div','','score');
      const measure = element('div','','measure');
      const countLabels = [];
      for (const [kind,n] of Object.entries(counts)) {
        if (!n) continue;
        const segment = element('span','',kind);
        segment.style.flex = String(n);
        measure.append(segment);
        countLabels.push(n + ' ' + names[kind].toLowerCase());
      }
      measure.setAttribute('role','img');
      measure.title = countLabels.join(' · ');
      measure.setAttribute('aria-label',measure.title);
      meter.append(measure,element('b',total + '/' + properties));
      const status = results[state.feature].kind;
      const choice = element('div','','slots');
      for (const side of ['left','right']) {
        const pick = button(side === 'left' ? 'Left' : 'Right', () => editSnapshot({[side]:release.id}));
        pick.setAttribute('aria-label','Load ' + shortName(release) + ' on the ' + side);
        pick.setAttribute('aria-pressed',String(state[side] === release.id));
        pick.dataset.slot = family + '-' + side;
        choice.append(pick);
      }
      const badge = element('span',names[status],'state ' + status);
      badge.prepend(element('span',state.feature + ' · ','mobile-effect'));
      line.append(info, meter, badge, choice);
      standings.append(line);
    }
    if (focused) [...standings.querySelectorAll('button')].find(b=>b.dataset.slot===focused)?.focus({preventScroll:true});
    $('#see-pair').textContent = 'See ' + shortName(db.releases.get(state.left)) + ' vs ' + shortName(db.releases.get(state.right)) + ' ↑';
    $('#month-note').replaceChildren(
      document.createTextNode('Bars count the ' + properties + ' selected properties in each family’s most recent recorded release through ' + localDate(through) + '. A release stays here until the next one, even if it was retired. Choose Left and Right to change the windows above. '),
      anchor('MDN v' + db.version, github.replace('/blob/', '/tree/')),
      document.createTextNode(' · ' + localDate(db.edition) + '.')
    );
  }

  function renderRace() {
    const {feature,prefix} = state;
    const firsts = [...db.families.keys()].map(id=>({id,row:firstUse(db,id,feature,prefix)}))
      .sort((a,b)=>(a.row?.date || 'z').localeCompare(b.row?.date || 'z'));
    const start = Number(dates[0].slice(0,4)), end = Number(dates.at(-1).slice(0,4));
    $('#chart-title').textContent = 'Who got ' + feature + ' first?';
    $('#chart-note').textContent = 'Earliest recorded desktop releases, ' + start + '–' + end + (prefix ? ', including prefixed support.' : ', standard spelling only.') + ' Choose a row to load that release on the right.';
    $('#race').replaceChildren();
    for (const {id,row} of firsts) {
      const line = row ? button('',()=>update({right:row.id},true),'race-line') : element('div','','race-line unavailable');
      const track = element('span','','track');
      const info = element('span','','stamp');
      if (row) {
        const marker = element('span','','marker');
        marker.style.left = 100 * (Number(row.date.slice(0,4)) - start) / Math.max(1,end-start) + '%';
        track.append(marker);
        const r = status(db,row.id,feature,prefix).rule;
        info.append(element('strong',localDate(row.date)),element('span',r.prefix || 'standard'));
      } else info.textContent = 'No match';
      line.append(element('b',row ? shortName(row) : db.browsers[id].name),track,info);
      $('#race').append(line);
    }
    const labels = element('div','','axis');
    labels.append(element('span',String(start)),element('span',String(end)));
    $('#race').append(labels);
    const references = element('p','','caption');
    references.append(anchor(feature+' records',propertyURL(feature)), document.createTextNode(' · Release dates by family '));
    for (const [key,browser] of Object.entries(db.browsers)) {
      references.append(document.createTextNode(' '),anchor(key === 'ie' ? 'IE' : browser.name,dateURL(key)));
    }
    $('#race').append(references);
  }

  function render() {
    $('#use-versions').disabled=state.left===state.right;
    $('#copy-status').textContent = '';
    $('#link').hidden = true;
    $('#effect').value = state.feature;
    $('#prefix').checked = state.prefix;
    const pair = fragment({...state,month:undefined});
    db.examples.forEach((row,i) => $('#examples').children[i].setAttribute('aria-pressed',String(fragment(example(row))===pair)));
    renderWindow('left');
    renderWindow('right');
    const feature = db.features[state.feature];
    $('#verdict').replaceChildren(anchor(state.feature + ' ↗',propertyURL(state.feature)),element('span',feature.note),
      element('span', ['left','right'].map(k=>shortName(db.releases.get(state[k]))+' '+names[status(db,state[k],state.feature,state.prefix).kind]).join('. '), 'visually-hidden'));
    renderHistory();
    renderRace();
    const a=db.releases.get(state.left), b=db.releases.get(state.right);
    $('#a').textContent = shortName(a);
    $('#b').textContent = shortName(b);
    const rows = comparison(db, state);
    const difference = rows.filter(r=>r.left.on!==r.right.on).length;
    $('#tally').textContent = difference + ' of ' + rows.length + ' effects work in only one of the two versions with these settings. Select any property to see its effect.';
    $('#matrix').replaceChildren();
    for (const row of rows) {
      const line=button('',()=>update({feature:row.prop},true),'property');
      line.setAttribute('aria-pressed',String(state.feature===row.prop));
      line.append(element('span',row.prop),element('span',names[row.left.kind],row.left.kind),element('span',names[row.right.kind],row.right.kind));
      $('#matrix').append(line);
    }
    $('#sources-for').replaceChildren(anchor(state.feature+' support statements', propertyURL(state.feature)),document.createTextNode(' · '),anchor(shortName(a)+' release records',dateURL(a.family)),document.createTextNode(' · '),anchor(shortName(b)+' release records',dateURL(b.family)));
  }
  const loadGame=mountButtonGame({db,propertyURL,dateURL,lab:()=>state,
    inspect:pair=>update(pair,true),showTime:()=>jump.click()});
  window.addEventListener('hashchange',()=>{
    loadGame(location.hash);
    if (location.hash.startsWith('#left=') || location.hash.startsWith('#month=')) {
      state=parseLink(db,location.hash);
      render();
      if (state.view === 'history') showHistory();
    }
  });
  render();
  $('#workspace').hidden = false;
  $('#loading').hidden = true;
  loadGame(location.hash);
  if (state.view === 'history') showHistory();
}

fetch('./data/compat.json').then(r=>{
  if (!r.ok) throw Error('Missing edition');
  return r.json();
}).then(openLab).catch(()=>{ $('#loading').textContent='The compatibility records could not be opened. Reload this page to try again, or use the MDN source below.'; });
