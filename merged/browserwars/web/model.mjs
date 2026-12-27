/** All release comparisons use MDN's index. Never convert e.g. 12.1 to a decimal. */
export function buildIndex(data) {
  const releases = new Map(), families = new Map();
  for (const [family, browser] of Object.entries(data.browsers)) {
    const versions = browser.versions.map(([version, date, index]) => ({
      family, id: family + '-' + version, name: browser.name, version, date, index
    })).sort((a, b) => a.index - b.index);
    families.set(family, versions);
    for (const item of versions) releases.set(item.id, item);
  }
  // A date view follows publication order, including any backports. Ties use
  // the higher release index. Compatibility windows still follow indices.
  const chronological = [...releases.values()].sort((a,b) => a.date.localeCompare(b.date) || a.index - b.index);
  const months = [];
  const cursor = new Date(chronological[0].date.slice(0,7) + '-01T00:00:00Z');
  while (cursor.toISOString().slice(0,7) <= data.edition.slice(0,7)) {
    months.push(cursor.toISOString().slice(0,7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return { ...data, releases, families, chronological, months };
}

export function example([,left,right,feature,prefix]) {
  return {left, right, feature, prefix};
}

export function parseLink(db, hash) {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const state = example(db.examples[0]);
  for (const key of ['left', 'right']) if (db.releases.has(q.get(key))) state[key] = q.get(key);
  if (Object.hasOwn(db.features, q.get('feature'))) state.feature = q.get('feature');
  if (['1', '0'].includes(q.get('prefix'))) state.prefix = q.get('prefix') === '1';
  if (db.months.includes(q.get('month'))) {
    state.month = q.get('month');
    if (q.get('view') === 'history') state.view = 'history';
  }
  return state;
}

export function fragment({left, right, feature, prefix, month, view}) {
  const query = new URLSearchParams({left, right, feature, prefix: prefix ? '1' : '0'});
  if (month) {
    query.set('month',month);
    if (view === 'history') query.set('view',view);
  }
  return '#' + query;
}

export function status(db, id, feature, prefix) {
  const {family, index} = db.releases.get(id);
  const position = v => db.releases.get(family + '-' + v).index;
  const rules = db.features[feature].support[family];
  const active = rules.filter(r =>
    index >= position(r.from) && (r.until === null || index < position(r.until))
  );
  const standard = active.find(r => !r.prefix);
  const prefixed = active.find(r => r.prefix);
  if (standard) return {kind:'standard', on:true, rule:standard};
  if (prefixed) return {kind:prefix ? 'prefixed' : 'disabled', on:prefix, rule:prefixed};
  return {kind:'absent', on:false, rule:null};
}

export function firstUse(db, family, feature, prefix) {
  return db.families.get(family).find(row => status(db, row.id, feature, prefix).on);
}

export function nearest(db, family, otherId) {
  const distance = row => Math.abs(Date.parse(row.date) - Date.parse(db.releases.get(otherId).date));
  return db.families.get(family).reduce((a,b) => distance(b) < distance(a) ? b : a);
}

export function comparison(db, state) {
  return Object.keys(db.features).map(prop => ({
    prop, left:status(db,state.left,prop,state.prefix), right:status(db,state.right,prop,state.prefix)
  }));
}

export function exportComparison(db, state) {
  const lines = [['mdn_edition','browser','version','released','property','allow_prefixes','result','matching_prefix','from_version','removed_in']];
  for (const row of comparison(db, state)) for (const side of ['left','right']) {
    const release = db.releases.get(state[side]);
    const { kind, rule } = row[side];
    lines.push([db.version,release.name,release.version,release.date,row.prop,state.prefix,kind,
      rule?.prefix ? rule.prefix + row.prop : '',rule?.from ?? '',rule?.until ?? '']);
  }
  return csv(lines);
}

function csv(lines) {
  return lines.map(line => line.map(value => '"' + String(value).replaceAll('"','""') + '"').join(',')).join('\r\n') + '\r\n';
}

export function selectedMonth(db, state) {
  // Follow the later window until the visitor chooses a month explicitly.
  return state.month || [state.left, state.right].map(id => db.releases.get(id).date).sort()[1].slice(0,7);
}

export function snapshot(db, state) {
  const month = selectedMonth(db,state);
  if (!db.months.includes(month)) throw new RangeError('Month outside this edition');
  const [year, number] = month.split('-').map(Number);
  const end = new Date(Date.UTC(year, number, 0)).toISOString().slice(0,10);
  const through = end > db.edition ? db.edition : end;
  const byFamily = new Map();
  for (const release of db.chronological) {
    if (release.date > through) break;
    byFamily.set(release.family,release);
  }
  const props = Object.keys(db.features);
  const rows = [...db.families.keys()].map(family => {
    const release = byFamily.get(family);
    if (!release) return {family};
    const results = Object.fromEntries(props.map(prop => [prop,status(db,release.id,prop,state.prefix)]));
    const counts = {standard:0, prefixed:0, disabled:0, absent:0};
    for (const result of Object.values(results)) counts[result.kind]++;
    return {family, release, results, counts, total:counts.standard + counts.prefixed};
  });
  const supported = rows.filter(r => r.results?.[state.feature].on).length;
  return {month, through, rows, properties:props.length, available:byFamily.size, supported};
}

export function exportSnapshot(db, state) {
  const {through, rows} = snapshot(db,state);
  const lines = [['mdn_version','mdn_edition','as_of','browser','version','released','property','allow_prefixes','result','matching_prefix','from_version','removed_in']];
  for (const {release, results} of rows) {
    if (!release) continue;
    for (const [prop,{kind, rule}] of Object.entries(results)) {
      lines.push([db.version,db.edition,through,release.name,release.version,release.date,prop,state.prefix,kind,
        rule?.prefix ? rule.prefix + prop : '',rule?.from ?? '',rule?.until ?? '']);
    }
  }
  return csv(lines);
}

// Build a month-by-month history of changes to the result shown in a row.
// Multiple releases in one month count once, using the last one by date.
// A family's first record counts when it introduces a property spelling.
export function changes(db, feature, prefix) {
  const months = new Map();
  for (const release of db.chronological) {
    const month = release.date.slice(0,7);
    if (!months.has(month)) months.set(month,new Map());
    months.get(month).set(release.family,release);
  }
  const previous = new Map(), events = [];
  for (const [month,releases] of months) {
    const transitions = [];
    for (const [family,release] of releases) {
      const before = previous.get(family);
      const after = status(db,release.id,feature,prefix).kind;
      if (before ? before !== after : after !== 'absent') {
        transitions.push({release,before,after});
      }
      previous.set(family,after);
    }
    if (transitions.length) events.push({month, transitions});
  }
  return events;
}
