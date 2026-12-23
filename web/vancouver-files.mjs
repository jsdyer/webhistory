// One directed edge per pair of files with at least one explicit ID match.
const fmt = n => n.toLocaleString('en-CA');
const number = n => String(n).padStart(2,'0');
const pct = (n, total) => n>0 && n/total<0.001 ? '<0.1%' : (100*n/total).toFixed(1)+'%';
const sum = (rows, key) => rows.reduce((a, row) => a+row[key], 0);
const size = n => n >= 1e9 ? (n/1e9).toFixed(2)+' GB' : (n/1e6).toFixed(2)+' MB';

export function fileModel(data) {
  const files = data.files.map(f => ({
    ...f, records:Object.values(f.recordTypes).reduce((a,b)=>a+b,0), revisits:f.recordTypes.revisit||0
  }));
  const groups = [...new Set(files.map(f=>f.group))].sort((a,b)=>a-b).map(group => {
    const members = files.filter(f=>f.group===group);
    return {group, members, records:sum(members,'records'), revisits:sum(members,'revisits'),
      compressedBytes:sum(members,'compressedBytes'), pre2019:sum(members,'pre2019')};
  });
  const pairs = files.flatMap(s => files.map(t => ({
    from:s.file, to:t.file, count:data.revisitIDs.filePairs[s.file]?.[t.file]||0
  })));
  const cross = pairs.filter(p=>p.from!==p.to && p.count).sort((a,b)=>b.count-a.count);
  const routes = (file, direction) => cross
    .filter(p => (direction==='in' ? p.to : p.from)===file)
    .map(p => ({...p, peer:direction==='in' ? p.from : p.to}));
  return {files, groups, pairs, cross, routes};
}

export function fileCsv(model,mode) {
  if (mode==='inventory') {
    const types = Object.keys(model.files[0].recordTypes);
    return [['file','seed_group','segment','compressed_bytes','records','pre_2019_revisits',...types],
      ...model.files.map(f=>[f.file,f.group,f.segment,f.compressedBytes,f.records,f.pre2019,...types.map(k=>f.recordTypes[k])])]
      .map(row=>row.join(',')+'\r\n').join('');
  }
  const table = mode==='groups' ?
    [['seed_group','files','records','compressed_bytes','revisits','pre_2019_revisits'],
      ...model.groups.map(g=>[g.group,g.members.length,g.records,g.compressedBytes,g.revisits,g.pre2019])] :
    [['source_file','target_file','revisit_id_matches'],...model.pairs.map(p=>[p.from,p.to,p.count])];
  return table.map(row=>row.join(',')+'\r\n').join('');
}

function make(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = 'vf-'+cls;
  if (text!=null) el.textContent = text;
  return el;
}

function button(label, click) {
  const b = make('button','',label);
  b.type = 'button';
  b.addEventListener('click', click);
  return b;
}

function toggles(label, key, options, change) {
  const group = make('div','toggles');
  group.setAttribute('role','group');
  group.setAttribute('aria-label',label);
  for (const [value,name] of options) {
    const b = button(name,()=>change(value));
    b.setAttribute('data-vf-'+key,value);
    group.append(b);
  }
  return group;
}

function select(parent, attr, value) {
  for(const b of parent.children) b.setAttribute('aria-pressed',String(b.getAttribute('data-vf-'+attr)===String(value)));
}

function breakdown(data) {
  const {otherFile,sameFile,idNotInSet,noRefersToID} = data.revisitIDs.matches;
  const strip = make('div','strip');
  const key = make('div','legend');
  strip.setAttribute('aria-hidden','true');
  for (const [label,n] of [['Another file',otherFile],['Same file',sameFile],['ID absent from set',idNotInSet],['No target ID',noRefersToID]]) {
    const piece = make('i');
    piece.style.flexGrow = n;
    strip.append(piece);
    const entry = make('span','',label+' ');
    entry.append(make('strong','',fmt(n)));
    key.append(entry);
  }
  const block = make('div','overview');
  const matched = otherFile+sameFile;
  block.append(make('p','', 'Of '+fmt(data.recordTypes.revisit)+' revisits, '+fmt(matched)+
    ' point to a record ID found in this crawl. '+fmt(otherFile)+' of those matches ('+
    pct(otherFile,matched)+') cross a file boundary.'),strip,key);
  return block;
}

function flow(file, routes, incoming, follow) {
  const graph = make('div','graph');
  graph.dataset.incoming = String(incoming);
  const hub = make('strong','hub','File '+number(file));
  if (!routes.length) {
    graph.append(hub,make('span','empty',incoming ? 'No matches from other files.' : 'No matches in other files.'));
    return graph;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('viewBox','0 0 200 '+routes.length*50);
  const list = make('div','peers');
  routes.forEach(({peer,count,from,to},i) => {
    const path = document.createElementNS(ns,'path');
    const y = 25+i*50;
    const start = 25*routes.length+(i-(routes.length-1)/2)*5;
    path.setAttribute('d','M0 '+start+' C90 '+start+' 110 '+y+' 200 '+y);
    path.setAttribute('stroke-width',String(1.5+17*Math.sqrt(count/routes[0].count)));
    svg.append(path);
    const b = button(null,()=>follow(peer));
    b.append(make('span','','File '+number(peer)),make('strong','',fmt(count)));
    b.setAttribute('aria-label','File '+from+' to file '+to+', '+fmt(count)+' ID matches. Explore file '+peer);
    b.dataset.vfPeer = peer;
    list.append(b);
  });
  graph.append(hub,svg,list);
  return graph;
}

function filesView(model,data) {
  let active = model.cross[0]?.from ?? model.files[0].file;
  let direction = 'out';
  const box = make('div','files');
  const picker = make('div','picker');
  const detail = make('div','detail');
  const choices = make('div','choices');
  const meta = make('div','meta');
  const result = make('div','result');
  const title = make('h4');
  const directionButtons = toggles('Direction of matches','direction', [['out','Links to'],['in','Links from']], v=>{
    direction=v;
    update();
  });
  for (const f of model.files) {
    const b = button(number(f.file),()=>{ active=f.file; update(); });
    b.dataset.vfFile = f.file;
    b.setAttribute('aria-label','File '+f.file+', group '+f.group+', segment '+f.segment);
    choices.append(b);
  }
  result.setAttribute('aria-live','polite');
  picker.append(make('h4','','Choose a file'),choices,meta);
  detail.append(directionButtons,result);
  box.append(picker,detail);
  function update() {
    select(choices,'file',active);
    select(directionButtons,'direction',direction);
    const incoming = direction==='in';
    const f = model.files.find(row=>row.file===active);
    const routes = model.routes(active,direction);
    const same = data.revisitIDs.filePairs[active]?.[active] || 0;
    meta.replaceChildren(make('strong','','Group '+f.group+' · segment '+String(f.segment).padStart(5,'0')),
      make('p','',fmt(f.records)+' records · '+size(f.compressedBytes)+' compressed'),
      make('p','',fmt(f.pre2019)+' of '+fmt(f.revisits)+' revisits point to dates before 2019.'));
    const count = sum(routes,'count');
    title.textContent = fmt(count)+(count===1?' match':' matches')+(incoming?' from other files':' in other files');
    const graph = flow(active,routes,incoming,peer=>{
      active=peer;
      direction = incoming?'out':'in';
      update();
      directionButtons.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    });
    result.replaceChildren(title,graph,make('p','caption','File '+number(active)+' also has '+fmt(same)+' same-file '+(same===1?'match.':'matches.')));
  }
  update();
  return box;
}

function groupView(model,data) {
  const box = make('div','groups');
  const choices = make('div','compare');
  const result = make('div','result');
  const intro = make('p','caption','Each bar shows a share of the full crawl. Choose a group for its files and totals.');
  result.setAttribute('aria-live','polite');
  function update(g) {
    select(choices,'group',g.group);
    const label = g.members.length===1 ? 'File ' : 'Files ';
    result.replaceChildren(make('h4','','Group '+g.group),
      make('p','caption',label+g.members.map(f=>number(f.file)).join(', ')),
      make('strong','large',fmt(g.records)+' records'),
      make('p','',size(g.compressedBytes)+' compressed'),
      make('p','caption',fmt(g.pre2019)+' of '+fmt(g.revisits)+' revisits point to dates before 2019.'));
  }
  const labels = make('div','labels');
  labels.append(make('span','','Group'),make('span','','Records'),make('span','','Compressed bytes'));
  for (const g of model.groups) {
    const b = button(null,()=>update(g));
    b.dataset.vfGroup = g.group;
    b.setAttribute('aria-label','Group '+g.group+', '+pct(g.records,data.totalRecords)+' of records and '+
      pct(g.compressedBytes,data.compressedBytes)+' of compressed bytes');
    b.append(make('strong','',number(g.group)));
    for (const [n,total] of [[g.records,data.totalRecords],[g.compressedBytes,data.compressedBytes]]) {
      const cell = make('span','share');
      const bar = make('i');
      bar.style.width = 100*n/total+'%';
      cell.append(bar,make('span','',pct(n,total)));
      b.append(cell);
    }
    choices.append(b);
  }
  const left = make('div');
  left.append(labels,choices);
  box.append(left,result,intro);
  update(model.groups.reduce((a,b)=>a.compressedBytes>b.compressedBytes?a:b));
  return box;
}

export function renderFiles(container,data) {
  const model = fileModel(data);
  const shell = make('div','shell');
  const title = make('div','title');
  const csv = make('a','csv');
  const summary = make('p','intro');
  const overview = breakdown(data);
  const files = filesView(model,data);
  const groups = groupView(model,data);
  const note = make('p','note');
  const source = make('a','','Check the aggregate counts (JSON)');
  source.href = './vancouver-crawl.json';
  const controls = toggles('Compare archive files or seed groups','mode',[['files','Individual files'],['groups','Seed groups']],change);
  const row = make('div','row');
  const inventory=make('a','inventory','File totals CSV ↓');
  inventory.download='vancouver-'+data.job+'-files.csv';
  inventory.href='data:text/csv;charset=utf-8,'+encodeURIComponent(fileCsv(model,'inventory'));
  const downloads=make('div','downloads');
  downloads.append(inventory,csv);
  row.append(controls,downloads);
  function change(mode) {
    const isFiles = mode==='files';
    select(controls,'mode',mode);
    files.hidden = !isFiles;
    overview.hidden = !isFiles;
    groups.hidden = isFiles;
    csv.textContent = isFiles ? 'File pairs CSV ↓' : 'Groups CSV ↓';
    csv.href = 'data:text/csv;charset=utf-8,'+encodeURIComponent(fileCsv(model,mode));
    csv.download = 'vancouver-'+data.job+'-'+(isFiles?'file-pairs':'groups')+'.csv';
    const edge = model.cross[0];
    if (isFiles && edge) {
      summary.replaceChildren(make('strong','',fmt(edge.count)+' revisits in file '+number(edge.from)+' point to file '+number(edge.to)+'. '),
        'That one pair accounts for '+pct(edge.count,data.revisitIDs.matches.otherFile)+' of the '+fmt(data.revisitIDs.matches.otherFile)+' matches between files.');
    } else if (isFiles) summary.textContent = 'No explicit record IDs matched other files.';
    else {
      const g = model.groups.reduce((a,b)=>a.compressedBytes>b.compressedBytes?a:b);
      summary.replaceChildren(make('strong','','Group '+g.group+' takes up '+pct(g.compressedBytes,data.compressedBytes)+' of the compressed archive. '),
        'It contains just '+pct(g.records,data.totalRecords)+' of all records.');
    }
    note.replaceChildren(isFiles ? 'Select a linked file to follow the connection. Thicker lines show more ID matches within the selection. An unmatched ID may point to a capture outside this crawl. ' :
      'Each group represents a different starting point for the crawler. File numbering runs across the delivery, while segment numbers restart within each group. ',source);
  }
  title.append(make('h3','','How do the archive files fit together?'));
  shell.append(title,summary,row,files,groups,overview,note);
  change('files');
  container.replaceChildren(shell);
}
