export const rates = [[14.4,'14.4k'],[53.2,'Dial-up'],[1500,'1.5 Mb/s'],[50000,'50 Mb/s']];
export const units = {KB:'KB',requests:'requests',percent:'%',urls:'URLs'};
export const labels = {
  p10:'10th percentile',p25:'25th percentile',p50:'Median',p75:'75th percentile',p90:'90th percentile',
  urls:'Sample count',percent:'Percentage'
};

export function selection(metrics, args){
  const key = Object.hasOwn(metrics, args.metric) ? args.metric : 'bytesTotal';
  const series = metrics[key];
  const dates = Object.keys(series.rows).sort();
  const field = series.fields.includes(args.field) ? args.field : series.fields.includes('p50') ? 'p50' : series.fields[0];
  const common = dates.find(d=>series.rows[d].every(Boolean)) || dates[0];
  const from = dates.includes(args.from)?args.from:common;
  const to = dates.includes(args.to)?args.to:dates.at(-1);
  let i = dates.indexOf(from), j = dates.indexOf(to);
  if (i>=j) {
    if (j===0) j=1;
    i=0;
  }
  const index=series.fields.indexOf(field);
  const records=dates.map(date=>({date, values:series.rows[date].map(client=>client?.[index]??null)}));
  return {key, series, field, records, first:records[i], last:records[j], i,j};
}
export function move(state, which, pos){
  const {i,j,records} = state;
  const k = Math.max(0,Math.min(records.length-1,pos));
  const a = which==='from'?Math.min(k,records.length-2):Math.min(i,k-1);
  const b = which==='to'?Math.max(1,k):Math.max(j,a+1);
  return {from:records[Math.max(0,a)].date,to:records[b].date};
}
export function change(a,b,unit){
  if (a==null || b==null) return null;
  if(unit==='%') return {value:b-a,unit:'pp'};
  if(!a) return null;
  return {value:(b-a)*100/a,unit:'%'};
}
export function rateOk(rate){
  return Number.isFinite(rate)&&rate>=0.1&&rate<=100000000;
}
export function transfer(kb,rate){
  if (kb==null || !rateOk(rate)) return null;
  const bytes = Math.round(kb*1024);
  const now = new URLSearchParams({amount:bytes,units:'B','my-line':rate,minutes:1});
  return {bytes,seconds:bytes*8/(rate*1000),href:bytes?'https://coolcode.ca/slowweb/#transfer?'+now:null};
}
export function duration(sec){
  if(sec<1) return sec>0&&sec<.001?'<1 ms':Math.round(sec*1000)+' ms';
  if(sec<60) return +sec.toFixed(1)+' s';
  const s=Math.round(sec);
  return (s>=3600?Math.floor(s/3600)+' h ':'')+Math.floor(s%3600/60)+' min '+s%60+' s';
}
export function crossing(records,target,client){
  if(!Number.isFinite(target)||target<0)return null;
  return records.find(r=>r.values[client]!=null&&r.values[client]>=target)??null;
}
export function csv(s){
  return ['crawl,metric,field,units,desktop,mobile,source', ...s.records.slice(s.i,s.j+1).map(r=>
    [r.date,s.key,s.field,s.series.unit,...r.values,s.series.source].join(','))].join('\r\n')+'\r\n';
}
export function nearest(records,time){
  return records.reduce((best,r,i)=>Math.abs(Date.parse(r.date)-time)<Math.abs(Date.parse(records[best].date)-time)?i:best,0);
}
export function line(records,client,x,y){
  let path='', pen=false;
  for (const {date,values} of records){
    const n=values[client];
    if (n==null) {pen=false;continue}
    path+=(pen?'L':'M')+x(date).toFixed(2)+' '+y(n).toFixed(2);
    pen=true;
  }
  return path;
}
