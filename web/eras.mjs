// Join by calendar month only. MDN describes a browser release, HTTP Archive a crawl.
import {duration, rateOk, transfer} from './model.mjs';

export function browserMonth(db, date, feature, speed, {snapshot, fragment}) {
  const month = date.slice(0, 7);
  if (!db.months.includes(month) || !Object.hasOwn(db.features, feature)) return null;
  const view = {month, feature, prefix:false, view:'history'};
  const {rows, available, supported, through} = snapshot(db, view);
  const present = rows.filter(r => r.release);
  // Prefer an example pair where the standard spelling makes a difference.
  const left = present.find(r => !r.results[feature].on) || present[0];
  const right = present.find(r => r.results[feature].on && r !== left) || present.at(-1);
  const hash = fragment({...view, left:left.release.id, right:right.release.id});
  const params = new URLSearchParams(hash.slice(1));
  if (rateOk(speed)) params.set('kbps',speed);
  return {supported, available, through, href:'./browserwars/#' + params};
}

export function pageMonth(series, month, connection, feature) {
  const median = series.fields.indexOf('p50');
  const dates = Object.keys(series.rows).sort().filter(d => Number.isFinite(series.rows[d][0]?.[median]));
  if (dates.length < 2) return null;
  const first = dates[0], last = dates.at(-1);
  const date = dates.findLast(d => d.slice(0,7) === month);
  if (!date) return {first, last};
  const kb = series.rows[date][0][median];
  const speed = rateOk(+connection) ? +connection : 53.2;
  const time = duration(transfer(kb, speed).seconds);
  const query = new URLSearchParams({metric:'bytesTotal', field:'p50', from:date===last ? first : date,
    to:last, kbps:speed});
  if (feature && feature !== 'transform') query.set('css',feature);
  return {first, last, date, kb, speed, time, href:'../#'+query};
}
