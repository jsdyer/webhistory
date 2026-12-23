// Count references by their target dates. The archive contains no replay results here.
export const share = (n, total) => (100 * n / total).toFixed(1) + '%';

export function summarize({recordTypes, revisitDates, revisitAgeDays}) {
  const records = Object.entries(recordTypes);
  const dates = Object.entries(revisitDates).sort(([a],[b]) => a.localeCompare(b));
  const years = new Map();
  let total = 0;
  for (const [date, count] of dates) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10) !== date || !Number.isSafeInteger(count) || count <= 0) {
      throw new Error('Invalid reference date or count');
    }
    const year = date.slice(0,4);
    years.set(year, (years.get(year) || 0) + count);
    total += count;
  }
  if (!total || total !== recordTypes.revisit ||
      records.some(([,n]) => !Number.isSafeInteger(n) || n < 0)) {
    throw new Error('Check the WARC record totals');
  }
  const leading = [...dates].sort((a,b) => b[1]-a[1]).slice(0,2);
  const ages = revisitAgeDays ? ['sameDay','1-7','8-30','31-90','91-365','366+']
    .map(key => [key, revisitAgeDays[key] ?? 0]) : null;
  if (ages && (ages.reduce((sum,[,n]) => sum+n,0) !== total ||
      ages.some(([,n]) => !Number.isSafeInteger(n) || n < 0))) throw new Error('Check revisit ages');
  return {
    dates, ages, years: [...years], records, total, leading,
    allRecords: records.reduce((sum,[,n]) => sum+n, 0),
    leadingCount: leading.reduce((sum,[,n]) => sum+n, 0)
  };
}

export function windowCounts({years, total}, firstYear) {
  const inside = years.reduce((sum,[year,n]) => year >= firstYear ? sum+n : sum, 0);
  return {inside, outside: total-inside, percent: share(inside,total)};
}

export function exportView(summary, mode) {
  const key = {dates:'reference_date_utc', years:'reference_year_utc', records:'warc_type', ages:'utc_calendar_days'}[mode];
  const total = mode === 'records' ? summary.allRecords : summary.total;
  return [[key, 'records', 'denominator', 'percent'],
          ...summary[mode].map(([k,n]) => [
            mode === 'ages' ? (k === 'sameDay' ? '0' : k.replace('-',' to ')) : k,
            n,total,(100*n/total).toFixed(3)
          ])]
    .map(row => row.join(',')+'\r\n').join('');
}
