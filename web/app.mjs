import {labels,rates,selection,move,change,rateOk,transfer,duration,crossing,csv,nearest,line} from './model.mjs';

const $=id=>document.getElementById(id);
const clients=['Desktop','Mobile'];
const topics={bytesTotal:'Page size',bytesJs:'JavaScript',pctHttps:'Protocols',imgLazy:'Adoption',numUrls:'Crawl size'};
const dateText=new Intl.DateTimeFormat('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const day=d=>dateText.format(new Date(d));
const decimal=new Intl.NumberFormat('en-CA',{maximumFractionDigits:2});
const compact=new Intl.NumberFormat('en-CA',{notation:'compact',maximumFractionDigits:1});
const fmt=(val,u)=>val==null?'No reading':decimal.format(val)+(u==='%'?'%':' '+(u==='requests' && val===1?'request':u));
const node=(tag,s,cls='')=>{const el=document.createElement(tag);if(s!=null)el.textContent=s;el.className=cls;return el};
const link=(label,url)=>{const a=node('a',label);a.href=url;return a};
const btn=(label,fn)=>{const b=node('button',label);b.type='button';b.onclick=fn;return b};
const txt=(id,v)=>$(id).textContent=v;
const group=k=>k.startsWith('reqJs')||k==='bytesJs'?'bytesJs':k==='numUrls'?k:['pctHttps','h2','h3'].includes(k)?'pctHttps':['fontDisplay','imgLazy','swControlledPages'].includes(k)?'imgLazy':'bytesTotal';
const option=(text,val)=>new Option(text,val);
const q=()=>Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
let metrics,state,url,rate=53.2;
const badges=['desktop','mobile'];
let showEra = () => {};
let showGames = () => {};
let showMail = () => {};

async function loadMail() {
  const [{desktopBytes,capacity}, {records}] = await Promise.all([
    import('./mailhistory/model.mjs'), fetch('./mailhistory/quotas.json').then(r => r.json())
  ]);
  const plans = ['hot-before','gmail-launch'].map(id => records.find(r => r.id === id));
  if (plans.some(plan => !plan)) throw Error('Missing the 2004 mail plans');
  showMail = () => {
    const box = $('mail-counts');
    box.replaceChildren();
    for (const {date} of [state.first, state.last]) {
      const bytes = desktopBytes(metrics, date);
      if (bytes === null) {
        box.append(node('p', day(date)+' · No desktop page size for this crawl.'));
        continue;
      }
      const a = link(day(date)+' · '+decimal.format(bytes/1e6)+' MB →',
                     './mailhistory/#compare=hot-before,gmail-launch&page='+date);
      for (const plan of plans) {
        const count = capacity(plan.mb, bytes/1000);
        a.append(node('span', plan.provider+' ('+decimal.format(plan.mb)+' MB) · '+
                      decimal.format(count)+(count===1?' message':' messages')));
      }
      box.append(a);
    }
  };
  showMail();
}

async function loadGames() {
  const [{arcadeYear}, index] = await Promise.all([
    import('./game-years.mjs'), fetch('./game-years.json').then(r => r.json())
  ]);
  showGames = () => {
    const box = $('game-counts');
    box.replaceChildren(node('p', 'Flashpoint arcade entries · Edition '+day(index.edition)));
    for (const year of new Set([state.first.date.slice(0,4), state.last.date.slice(0,4)])) {
      const row = arcadeYear(index, year);
      if (!row) {
        box.append(node('p', year+' · No dated arcade entries.'));
        continue;
      }
      const a = link('', './'+row.href);
      a.append(node('b', year+' →'), node('span', decimal.format(row.Flash)+' Flash'),
               node('span', decimal.format(row.HTML5)+' HTML5'));
      const bar = node('meter');
      bar.max = row.Flash + row.HTML5 || 1;
      bar.value = row.Flash;
      bar.setAttribute('aria-label', 'Flash entries out of these two platforms in '+year);
      box.append(a);
      if (row.Flash + row.HTML5) box.append(bar);
    }
  };
  const before = index.pages['2017'], after = index.pages['2018'];
  if (before && after) {
    $('game-switch').onclick = () => render({metric:'bytesTotal', field:'p50', from:before.date, to:after.date});
    $('game-switch').disabled = false;
  }
  showGames();
}
async function loadBrowsers() {
  const [{browserMonth}, browserModel, data] = await Promise.all([
    import('./eras.mjs'), import('./browserwars/model.mjs'),
    fetch('./browserwars/data/compat.json').then(r => r.json())
  ]);
  const db = browserModel.buildIndex(data), select = $('era-effect');
  for (const [key, item] of Object.entries(db.features)) select.add(option(item.label+' · '+key, key));
  const requested = q().css;
  if (Object.hasOwn(db.features,requested)) select.value = requested;
  else if (Object.hasOwn(db.features, 'transform')) select.value = 'transform';
  $('era-control').hidden = false;
  showEra = () => {
    const box = $('era-results');
    box.replaceChildren();
    const months = new Set([state.first.date.slice(0,7), state.last.date.slice(0,7)]);
    for (const month of months) {
      const view = browserMonth(db, month, select.value, rate, browserModel);
      if (!view) {
        box.append(node('p', month+' falls outside the MDN edition.'));
        continue;
      }
      const label = day(view.through), score = view.supported+' of '+view.available;
      const a = link('',view.href), bar = node('meter');
      a.append(node('span',label+' →'), node('strong',score));
      bar.max = view.available;
      bar.value = view.supported;
      bar.setAttribute('aria-label', 'Supported desktop families on '+label);
      box.append(a, bar);
    }
    box.append(node('p','Choose a date to see the releases in MDN’s records.'));
  };
  select.onchange = settings;
  showEra();
}

function drawGraph(){
  if(!state)return;
  const {series,records,first,last}=state;
  const svg=$('graph');
  svg.replaceChildren();
  const width=Math.max(260,svg.getBoundingClientRect().width);
  const height=width<470?198:240, left=43, right=width-13, bottom=height-28, top=12;
  svg.setAttribute('viewBox','0 0 '+width+' '+height);
  const add=(tag,attrs,text)=>{
    const n=document.createElementNS(svg.namespaceURI,tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    if(text!=null)n.textContent=text;
    svg.append(n);
    return n;
  };
  const start=Date.parse(records[0].date),end=Date.parse(records.at(-1).date);
  const x=d=>left+(right-left)*((Date.parse(d)-start)/(end-start));
  const high=Math.max(.01,...records.flatMap(r=>r.values));
  const scale=10**Math.floor(Math.log10(high/4));
  const limit=Math.min(series.unit==='%'?100:Infinity,Math.ceil(high/4/scale)*4*scale);
  const y=n=>bottom-(bottom-top)*n/limit;
  add('rect',{x:x(first.date),y:top,width:x(last.date)-x(first.date),height:bottom-top,class:'active'});
  for(let i=0;i<=4;i++){
    const v=limit*i/4;
    add('line',{x1:left,x2:right,y1:y(v),y2:y(v),class:'gridline'});
    add('text',{x:left-6,y:y(v)+4,'text-anchor':'end'},compact.format(v));
  }
  const n=width>570?6:3;
  for(let i=0;i<=n;i++){
    const dt=new Date(start+(end-start)*i/n);
    add('text',{x:left+(right-left)*i/n,y:height-5,'text-anchor':i===n?'end':i===0?'start':'middle'},dt.getUTCFullYear());
  }
  for (const d of [first,last]){
    add('line',{x1:x(d.date),x2:x(d.date),y1:top,y2:bottom,class:'guide'});
  }
  for(let j=0;j<2;j++){
    add('path',{d:line(records,j,x,y),class:badges[j]});
    for(const row of [first,last]){
      if(row.values[j]!=null)add('circle',{cx:x(row.date),cy:y(row.values[j]),r:4.5,class:badges[j]});
    }
  }
  svg.onclick=e=>{
    const t=start+(end-start)*(e.clientX-svg.getBoundingClientRect().left-left)/(right-left);
    setEnd(nearest(records,t));
  };
}
function setEnd(j){update(move(state,'to',j))}
function update(patch){
  const {key,field,first,last}=state;
  render({metric:key,field,from:first.date,to:last.date,...patch});
}
function describe(){
  const {series,first,last}=state,unit=series.unit;
  $('summary').replaceChildren();
  clients.forEach((name,c)=>{
    const a=first.values[c],b=last.values[c],diff=change(a,b,unit);
    const row=node('section');
    const badge=node('h3',name,badges[c]);
    if (diff){
      const str=diff.value===0?'No change':(diff.value>0?'+':'')+fmt(diff.value,diff.unit);
      badge.append(node('span',str,'delta'));
    }
    row.append(badge,node('div',fmt(a,unit)+' → '+fmt(b,unit),'values'));
    $('summary').append(row);
  });
}
function discover(){
  const {series,last,first,field}=state;
  const box=$('discovery');
  box.replaceChildren();
  if (series.unit==='KB'){
    const idx=metrics.bytesTotal.fields.indexOf(field);
    const whole=metrics.bytesTotal.rows[first.date]?.[0]?.[idx];
    const js=metrics.bytesJs.rows[last.date]?.[0]?.[idx];
    if(whole>0 && js!=null){
      const text=day(last.date)+' desktop JavaScript ('+fmt(js,'KB')+') was '+decimal.format(js/whole*100)+'% of the size of a whole desktop page ('+fmt(whole,'KB')+') on '+day(first.date)+'. Both use the '+labels[field].toLowerCase()+'.';
      box.append(node('b','Scripts versus a whole page'),node('span',text),
        btn('View scripts',()=>update({metric:'bytesJs'})),btn('View pages',()=>update({metric:'bytesTotal'})));
    }
  }else{
    const count=metrics.numUrls.rows[last.date];
    if(count){
      box.append(node('b','Crawl context'),node('span',day(last.date)+' · '+clients.map((n,c)=>n+' '+fmt(count[c]?.[0],'URLs')).join(' · ')+'. Request shares use requests as the denominator.'),
        btn('See crawl sizes',()=>update({metric:'numUrls'})));
    }
  }
  box.hidden=!box.childNodes.length;
}
function settings(){
  const {key,field,first,last,series}=state;
  const args=new URLSearchParams({metric:key,field,from:first.date,to:last.date});
  if(series.unit==='KB'&&rateOk(rate))args.set('kbps',rate);
  if(series.unit!=='KB'&&$('target').value!==''&&$('target').checkValidity())args.set('target',$('target').value);
  const css = $('era-effect').value || q().css;
  if (css && css!=='transform' && /^[a-z-]{1,55}$/.test(css)) args.set('css',css);
  const hash='#'+args;
  showEra();
  showGames();
  $('share').href=hash;
  if(location.hash!==hash)history.replaceState(null,'',hash);
}
function race(){
  const out=$('race');out.replaceChildren();
  if(!rateOk(rate)){
    out.append(node('p','Enter a rate from 0.1 to 100,000,000 kb/s.'));return;
  }
  const {series,first,last}=state;
  txt('raceText',series.name+' · '+labels[state.field]+'. Each KB represents 1,024 bytes. Divide bits by line speed to estimate transfer time. Browser work, connection setup and delays are excluded.');
  clients.forEach((name,c)=>{
    const a=transfer(first.values[c],rate),b=transfer(last.values[c],rate);
    const row=node('div');
    row.append(node('strong',name,badges[c]),node('div',(a?duration(a.seconds):'—')+' → '+(b?duration(b.seconds):'—'),'values'));
    if(b?.href)row.append(link('Replay '+name.toLowerCase()+' in Slow Web',b.href));
    out.append(row);
  });
  for(const b of $('speeds').children)b.setAttribute('aria-pressed',String(+b.value===rate));
}
function milestones(){
  const out=$('milestones'),t=$('target'); out.replaceChildren();
  if(!t.value||!t.checkValidity()){out.append(node('p','Enter a nonnegative value within the scale.'));return}
  clients.forEach((name,c)=>{
    const record=crossing(state.records,+t.value,c);
    const row=node('div');row.append(node('strong',name,badges[c]));
    if(record){
      const index=state.records.indexOf(record);
      row.append(btn(day(record.date)+' · '+fmt(record.values[c],state.series.unit),()=>{
        if(index===0)update(move(state,'from',0));else setEnd(index);
        $('title').scrollIntoView({block:'center'});
      }));
    }else row.append(node('span','Not reached in these crawls.'));
    out.append(row);
  });
}
function source(){
  const {key,series,records,i,j,field,first,last}=state;
  txt('keys','Use '+key+', the crawl date (YYYY_MM_DD), desktop or mobile, and the '+field+' column. Values are in '+series.unit+'. The CSV includes all crawls between your dates.');
  const a=first.date.replaceAll('-','_'),b=last.date.replaceAll('-','_');
  $('references').replaceChildren(link('HTTP Archive report','https://httparchive.org/reports/'+series.report+'?start='+a+'&end='+b+'&view=list#'+key),document.createTextNode(' · '),link('Source JSON',series.source));
  txt('table-name',series.name+' · '+labels[field]+' · '+series.unit);
  if(url)URL.revokeObjectURL(url);
  url=URL.createObjectURL(new Blob([csv(state)],{type:'text/csv;charset=utf-8'}));
  $('csv').href=url;$('csv').download=key+'-'+field+'-'+first.date+'-'+last.date+'.csv';
  if(!$('details').open)return;
  const frag=document.createDocumentFragment();
  for(let k=records.length-1;k>=0;k--){
    const r=records[k];
    const row=node('tr');row.dataset.selected=String(k===i||k===j);
    row.append(node('th',day(r.date)),...r.values.map(v=>node('td',v==null?'—':v)));
    const cell=node('td');
    if(k<records.length-1) cell.append(btn('Start',()=>update(move(state,'from',k))));
    if(k>0)cell.append(btn('End',()=>setEnd(k)));
    row.append(cell);frag.append(row);
  }
  $('rows').replaceChildren(frag);
}
function render(args){
  const previous=state;
  state=selection(metrics,args);
  const {key,series,field,records,first,last,i,j}=state;
  $('metric').value=key;
  if(key!==previous?.key){
    const values=records.map(r=>r.date);
    $('from').replaceChildren(...values.slice(0,-1).map(v=>option(day(v),v)));
    $('to').replaceChildren(...values.slice(1).map(v=>option(day(v),v)));
    $('field').replaceChildren(...series.fields.map(k=>option(labels[k],k)));
    $('field').disabled=series.fields.length===1;
    $('target').max=series.unit==='%'?'100':'';
    txt('thresholdLabel',series.unit==='%'?'Target percentage':series.unit==='requests'?'Target request count':'Target URL count');
    $('target').value=series.unit==='%'?(key==='swControlledPages'?1:key==='imgLazy'||key==='h3'?25:50):series.unit==='requests'?(key==='reqJs'?15:70):1000000;
  }
  if(args.target!==undefined)$('target').value=args.target;
  $('field').value=field;$('from').value=first.date;$('to').value=last.date;
  $('end').max=records.length-1;$('end').value=j;$('end').setAttribute('aria-valuetext',day(last.date));
  $('prev').disabled=j<=1;$('next').disabled=j===records.length-1;
  for(const b of $('topics').children)b.setAttribute('aria-pressed',String(group(key)===b.dataset.key));
  txt('title',series.name+' · '+labels[field].toLowerCase());
  txt('units',series.unit==='%'?'Percent':series.unit);
  txt('range',records[0].date.slice(0,4)+' – '+records.at(-1).date.slice(0,4));
  txt('dates',day(first.date)+' → '+day(last.date));
  txt('note',series.note+(series.unit==='%'?' Changes use percentage points (pp).':''));
  describe();drawGraph();discover();
  $('transfer').hidden=series.unit!=='KB';
  $('threshold').hidden=series.unit==='KB';
  if(series.unit==='KB')race();else milestones();
  source();settings();showMail();
}
function restore(){
  const args=q();
  const effects=$('era-effect');
  if(effects.options.length) {
    effects.value=args.css||'transform';
    if(effects.selectedIndex<0)effects.selectedIndex=0;
  }
  rate=rateOk(+args.kbps)?+args.kbps:53.2;
  $('speed').value=rate;
  render(args);
}
function start(data){
  metrics=data.metrics;
  for(const [k,title] of Object.entries(topics)){
    const g=node('optgroup');g.label=title;
    for(const [key,v] of Object.entries(metrics))if(group(key)===k)g.append(option(v.name,key));
    $('metric').append(g);
  }
  for(const b of $('topics').children)b.onclick=()=>render({metric:b.dataset.key});
  $('metric').onchange=e=>update({metric:e.target.value});
  $('field').onchange=e=>update({field:e.target.value});
  $('from').onchange=e=>update(move(state,'from',e.target.selectedIndex));
  $('to').onchange=e=>setEnd(e.target.selectedIndex+1);
  $('prev').onclick=()=>setEnd(state.j-1);
  $('next').onclick=()=>setEnd(state.j+1);
  $('end').oninput=e=>setEnd(+e.target.value);
  $('full').onclick=()=>update({from:state.records[0].date,to:state.records.at(-1).date});
  $('source-nav').onclick=e=>{e.preventDefault();$('details').open=true;$('details').scrollIntoView()};
  $('share').onclick=async e=>{
    e.preventDefault();
    const share=$('share');
    try{
      await navigator.clipboard.writeText(share.href);
      share.textContent='Copied';
      txt('copied','Link copied to clipboard');
    }catch{
      share.textContent='Copy from address bar';
      txt('copied','The selected link is in the address bar.');
    }
    setTimeout(()=>{share.textContent='Copy link';txt('copied','')},3500);
  };
  $('speed').oninput=e=>{rate=+e.target.value;race();settings()};
  for(const [speed,name] of rates){
    const button=btn(name,()=>{$('speed').value=speed;$('speed').oninput({target:$('speed')})});
    button.value=speed;$('speeds').append(button);
  }
  $('target').oninput=()=>{milestones();settings()};
  $('details').ontoggle=()=>{if($('details').open)source()};
  $('loading').hidden=true;$('tool').hidden=false;
  const anchor=['#sources','#vancouver'].includes(location.hash) ? location.hash : null;
  restore();
  loadMail().catch(() => {
    $('mail-counts').textContent = 'Open Mail History to inspect the original limits.';
  });
  loadGames().catch(() => {
    $('game-counts').textContent = 'Open Plugin Era to read the saved records.';
  });
  loadBrowsers().catch(() => {
    $('era-results').textContent = 'Compatibility preview unavailable. Open Browser Wars to retry.';
  });
  if(anchor){
    history.replaceState(null,'',anchor);
    $(anchor.slice(1)).scrollIntoView();
  }
  window.addEventListener('hashchange',()=>{
    if(['#main','#sources','#vancouver'].includes(location.hash))return;
    restore();
  });
  new ResizeObserver(drawGraph).observe($('graph'));
}
fetch('./data.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(start).catch(e=>{
  $('loading').hidden=false;txt('loading','The comparison could not load. Please reload or see the source links below.');console.error(e);
});
