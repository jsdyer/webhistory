// Archive releases are annual observations. Never label them as monthly
// shares or as evidence that a particular browser supported a plug-in.
export function arcadeYear(index, year) {
  const counts = index.games[year];
  if (!counts) return null;
  const params = new URLSearchParams({a:'Flash', b:'HTML5', year, library:'arcade', edition:index.edition});
  return {...counts, href:'pluginera/#'+params};
}

export function sameYear(index, year) {
  const page = index.pages[year];
  const other = index.pages[year-1] || index.pages[year+1];
  const month = year+'-12' > index.browserLast ? index.browserLast : year+'-12';
  const result = {};
  if (month.startsWith(year+'-') && month >= index.browserFirst) {
    result.month = month;
    result.browsers = '../browserwars/#month='+month+'&view=history&feature=transform&prefix=0';
  }
  if (page && other) {
    const [from,to] = [page.date,other.date].sort();
    result.date = page.date;
    result.kb = page.kb;
    result.other = other.date.slice(0,4);
    result.compare = '../#'+new URLSearchParams({metric:'bytesTotal', field:'p50', from, to});
  }
  return result;
}
