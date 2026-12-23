const labels = {pdf:'PDF', video:'Video', html:'HTML', image:'Image', javascript:'JavaScript',
  other:'Other', css:'CSS', text:'Other text', unknown:'Unknown', font:'Font'};
const fmt = n => n.toLocaleString('en-CA');
const pct = p => p>0 && p<0.001 ? '<0.1%' : (100*p).toFixed(1)+'%';
const size = n => {
  for (const [unit, scale] of [['GB',1e9],['MB',1e6],['kB',1e3]]) {
    if (n>=scale) return (n/scale).toFixed(2)+' '+unit;
  }
  return fmt(Math.round(n))+' B';
};
const element = (tag,cls,text) => {
  const node = document.createElement(tag);
  node.className = 'vb-'+cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function formats({responseFormats, responseBlockBytesByFormat, recordTypes}) {
  const total = recordTypes.response;
  const bytes = Object.values(responseBlockBytesByFormat).reduce((sum,n)=>sum+n,0);
  const rows = Object.entries(responseFormats).map(([key,count])=>{
    const length = responseBlockBytesByFormat[key];
    if (!Number.isSafeInteger(count) || count<=0 || !Number.isSafeInteger(length) || length<0) {
      throw new Error('Check response counts and lengths');
    }
    return {key, count, length, frequency:count/total, weight:length/bytes, mean:length/count};
  });
  if (!bytes || rows.length!==Object.keys(responseBlockBytesByFormat).length ||
      rows.reduce((a,r)=>a+r.count,0)!==total) throw new Error('Check format totals');
  return {total,bytes,rows};
}

function exportLink(label,name,rows) {
  const link=element('a','csv',label);
  link.download=name+'.csv';
  link.href='data:text/csv;charset=utf-8,'+encodeURIComponent(rows.map(r=>r.join(',')+'\r\n').join(''));
  return link;
}

function bar(share) {
  const track=element('span','track');
  const ink=element('i','ink');
  ink.style.width=(100*share)+'%';
  track.setAttribute('aria-hidden','true');
  track.append(ink);
  return track;
}

function httpDetails(data) {
  const details=element('details','http');
  const schemes=data.responsesAndRevisitsByScheme;
  const n = data.recordTypes.response;
  details.append(element('summary','summary','HTTP status codes and web addresses'));
  const codes = Object.entries(data.responseStatus);
  const list=element('dl','codes');
  for (const [status,count] of codes) {
    const row=element('div','code');
    row.append(element('dt','status',status==='unknown'?'Unknown':'HTTP '+status),element('dd','n',fmt(count)));
    list.append(row);
  }
  details.append(element('p','note','Status codes describe the server replies the crawler saved. The '+fmt(n)+
    ' responses include replies such as 403 (forbidden) and 404 (not found). These counts cannot measure current site health or replay success.'),
    list,exportLink('Status counts (CSV) ↓','vancouver-'+data.job+'-status',[['status','responses'],...codes]),
    element('p','note','Across '+fmt(n+data.recordTypes.revisit)+' responses and revisits, '+fmt(schemes.https)+
      ' used HTTPS and '+fmt(schemes.http)+' used HTTP. The other '+fmt(schemes.otherOrMissing)+
      ' had another scheme or none recorded. The HTTP and HTTPS records cover '+fmt(data.distinctHttpTargets)+
      ' distinct addresses, including assets such as stylesheets.'));
  return details;
}

export function renderFormats(container,data) {
  const {total,bytes,rows}=formats(data);
  const base='vancouver-'+data.job;
  const heading=element('div','heading');
  heading.append(element('h3','title','What took up the most space?'),
    exportLink('All formats (CSV) ↓',base+'-formats',[
      ['format','responses','response_block_bytes','total_responses','total_response_block_bytes'],
      ...rows.map(r=>[r.key,r.count,r.length,total,bytes])]));
  const video=rows.find(row=>row.key==='video');
  const html=rows.find(row=>row.key==='html');
  const story=element('p','story');
  story.append(element('strong','accent','The '+fmt(video.count)+' video responses took more space than all '+
    fmt(html.count)+' HTML responses combined. '),'Together they accounted for '+size(video.length)+', compared with '+size(html.length)+' for HTML.');
  const grid=element('div','grid');
  const rank=element('div','rank');
  const chooser=element('div','order');
  chooser.setAttribute('role','group');
  chooser.setAttribute('aria-label','Rank formats by');
  const list=element('div','rows');
  list.setAttribute('role','group');
  list.setAttribute('aria-label','Choose a format to compare its shares');
  const readout=element('div','detail');
  readout.setAttribute('role','status');
  readout.setAttribute('aria-atomic','true');
  const buttons = new Map();
  function choose(row) {
    for (const [key,button] of buttons) button.setAttribute('aria-pressed',String(row.key===key));
    readout.replaceChildren(element('h4','name',labels[row.key]));
    for (const [label,share,note] of [
      ['responses',row.frequency,fmt(row.count)+' of '+fmt(total)+' responses'],
      ['bytes',row.weight,size(row.length)+' of '+size(bytes)+' in response blocks']
    ]) {
      const block=element('div',label);
      block.append(element('b','percent',pct(share)),bar(share),element('span','caption',note));
      readout.append(block);
    }
    readout.append(element('div','mean','Mean size per response · '+size(row.mean)),
      element('span','exact',fmt(row.length)+' bytes in this category'));
  }
  function rankBy(metric) {
    for (const b of chooser.children) b.setAttribute('aria-pressed',String(b.dataset.rank===metric));
    const ordered = [...rows].sort((a,b)=>b[metric]-a[metric]);
    for (const row of ordered) {
      const button=buttons.get(row.key);
      const value=metric==='count' ? fmt(row.count) : size(row[metric]);
      button.replaceChildren(element('span','label',labels[row.key]),bar(row[metric]/ordered[0][metric]),element('span','value',value));
      list.append(button);
    }
  }
  for (const row of rows) {
    const b=element('button','format');
    b.type='button';
    b.dataset.format=row.key;
    b.onclick=()=>choose(row);
    buttons.set(row.key,b);
  }
  for (const [metric,label] of [['length','Total size'],['count','Responses'],['mean','Mean size']]) {
    const b=element('button','sort',label);
    b.type='button';
    b.dataset.rank=metric;
    b.onclick=()=>rankBy(metric);
    chooser.append(b);
  }
  rankBy('length');
  choose(rows.find(row=>row.key==='pdf'));
  rank.append(chooser,list,element('p','hint','Each bar is relative to the top row. Select a format to compare its shares.'));
  grid.append(rank,readout);
  const note=element('p','note','We measured '+fmt(bytes)+' response block bytes before WARC compression. This includes HTTP headers when present. The complete compressed archive is '+
    size(data.compressedBytes)+' across all record types. Units use 1 GB = 1 billion bytes.');
  container.replaceChildren(heading,story,grid,note,httpDetails(data));
}
