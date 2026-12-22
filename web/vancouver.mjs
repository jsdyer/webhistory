import counts from './vancouver.json' with {type:'json'};

const controls = document.querySelector('#v-controls');
const plot = document.querySelector('#v-plot');
const format = number => number.toLocaleString('en-CA');
const years = {};
for (const [date, count] of Object.entries(counts.revisitDates)) {
  const year = date.slice(0,4);
  years[year] = (years[year] || 0) + count;
}

function render(mode) {
  const byYear = mode === 'years';
  const rows = Object.entries(byYear ? years : counts.recordTypes);
  const total = rows.reduce((sum, [,count]) => sum + count, 0);
  const prior = rows.filter(([key]) => key < '2019').reduce((sum, [,count]) => sum + count, 0);
  const summary = document.createElement('p');
  summary.textContent = byYear
    ? format(prior)+' of '+format(total)+' revisits ('+(100*prior/total).toFixed(1)+'%) refer to dates before 2019. Each bar shows a share of all revisits.'
    : format(total)+' records in one file. A single web request can leave several records, including a request, a response and metadata. Each bar shows a share of all records.';
  const list = document.createElement('ul');
  for (const [label, count] of rows) {
    const row = document.createElement('li');
    const track = document.createElement('span');
    const bar = document.createElement('i');
    const n = document.createElement('strong');
    n.textContent = format(count);
    bar.style.width = (100*count/total)+'%';
    track.setAttribute('aria-hidden','true');
    track.append(bar);
    row.append(label,track,n);
    list.append(row);
  }
  plot.replaceChildren(summary,list);
  for (const button of controls.querySelectorAll('button')) {
    button.setAttribute('aria-pressed',String(button.dataset.set === mode));
  }
}
for (const button of controls.querySelectorAll('button')) {
  button.addEventListener('click', () => render(button.dataset.set));
}
controls.hidden = false;
render('years');
