const seriesForm = document.getElementById('series-form');
const seriesKey = 'gridnote.periods.v1';
let periods = [];
let editing = null;
let seriesError = '';
try { periods = JSON.parse(sessionStorage.getItem(seriesKey)) || []; } catch {}
const day = 86400000;
function yearEnd(start) {
  const end = new Date(start+'T00:00:00Z');
  end.setUTCFullYear(end.getUTCFullYear()+1);
  return end.getTime()-day;
}
function seriesCheck(rows) {
  const sorted = [...rows].sort((a,b)=>a.start.localeCompare(b.start));
  for (const [i,row] of sorted.entries()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.start) || !/^\d{4}-\d{2}-\d{2}$/.test(row.end) || row.end < row.start ||
        !Number.isFinite(Date.parse(row.end)) || !Number.isFinite(Date.parse(row.start))) return 'dates';
    if (![row.offset,row.shortfall,row.generation ?? 0,row.cost ?? 0].every(n=>Number.isSafeInteger(n) && n>=0)) return 'number';
    if (i && (sorted[i-1].end > row.start || sorted[i-1].start === row.start)) return 'overlap';
  }
  return '';
}
if (!Array.isArray(periods) || periods.some(row=>!row || typeof row.start!=='string') || seriesCheck(periods)) periods=[];
function saveSeries() {
  try {sessionStorage.setItem(seriesKey,JSON.stringify(periods));} catch {}
}
function clearEntry() {
  editing=null;
  seriesError='';
  seriesForm.reset();
}
function renderSeries(lang) {
  const pl=lang==='pl';
  const t=(a,b)=>pl?a:b;
  const locale=pl?'pl-PL':'en-GB';
  const number=n=>n.toLocaleString(locale,{maximumFractionDigits:2});
  const date=d=>new Date(d+'T00:00:00Z').toLocaleDateString(locale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  const errors={
    dates:t('Sprawdź datę początku i końca.','Check the start and end dates.'),
    overlap:t('Daty pokrywają się z innym rozliczeniem.','These dates overlap another settlement.'),
    number:t('Wpisz wartości nieujemne z maksymalnie dwoma miejscami po przecinku.','Enter nonnegative values with up to two decimal places.')
  };
  document.getElementById('series-error').textContent=errors[seriesError] || '';
  document.getElementById('series-save').textContent=editing===null?t('Dodaj okres','Add period'):t('Zapisz zmiany','Save changes');
  document.getElementById('series-cancel').hidden=editing===null;
  const summary=document.getElementById('series-summary');
  const list=document.getElementById('series-list');
  summary.replaceChildren();
  list.replaceChildren();
  if (!periods.length) return;
  let covered=0, shortfall=0, days=0;
  for (const [i,row] of periods.entries()) {
    covered+=row.offset;
    shortfall+=row.shortfall;
    days+=(Date.parse(row.end)-Date.parse(row.start))/day+1;
    if (i && periods[i-1].end === row.start) days--;
    const entry=el('article','');
    entry.className='period-entry';
    entry.append(el('strong',date(row.start)+' – '+date(row.end)));
    const imports=row.offset+row.shortfall;
    if (imports) {
      const track=el('div',''),fill=el('i','');
      track.className='period-track';
      fill.style.width=(100*row.offset/imports)+'%';
      track.append(fill);entry.append(track);
    }
    entry.append(el('p',t('Pokryte opustem','Covered by solar credit')+' · '+number(row.offset/100)+' kWh  /  '+t('Pozostały pobór','Billable imports')+' · '+number(row.shortfall/100)+' kWh'));
    const edit=el('button',t('Edytuj','Edit')), remove=el('button',t('Usuń','Remove'));
    edit.onclick=()=>{
      editing=row.start;seriesError='';
      for(const field of ['start','end','offset','shortfall']) seriesForm.elements[field].value=field==='start'||field==='end'?row[field]:row[field]/100;
      for (const field of ['generation','cost']) seriesForm.elements[field].value=row[field]==null?'':row[field]/100;
      renderSeries(lang);seriesForm.elements.start.focus();
    };
    remove.onclick=()=>{periods=periods.filter(p=>p!==row);if(editing===row.start)clearEntry();saveSeries();renderSeries(lang);};
    entry.append(edit,remove);list.append(entry);
  }
  const first=periods[0].start, last=periods[periods.length-1].end;
  const span=(Date.parse(last)-Date.parse(first))/day+1;
  let heading=t('Niepełny rok','Partial year');
  if (Date.parse(last)>yearEnd(first)) heading=t('Suma wybranych okresów','Selected periods combined');
  else if (Date.parse(last)===yearEnd(first) && days===span) heading=t('Pełne 12 miesięcy','Full 12 months');
  const info=el('div','');
  info.append(el('h3',heading),el('p',date(first)+' – '+date(last)+' · '+number(days)+t(' dni rozliczonych',' days accounted for')));
  if (days<span) info.append(el('p',t('Dni bez rozliczenia: ','Days without a settlement: ')+number(span-days)));
  for (const [field,label,unit] of [
    ['generation',t('Produkcja z falownika','Inverter generation'),'kWh'],
    ['cost',t('Koszt energii czynnej brutto','Billed energy supply charge'),t('zł','PLN')]
  ]) {
    const known=periods.filter(row=>row[field]!=null);
    const value=known.length ? number(known.reduce((sum,row)=>sum+row[field],0)/100)+' '+unit : '—';
    const count=known.length===periods.length?'':' ('+known.length+'/'+periods.length+t(' okresów',' periods')+')';
    info.append(el('p',label+' · '+value+count));
  }
  const imports=covered+shortfall;
  const chart=el('div','');
  chart.className='series-chart';
  chart.append(el('strong',t('Pobór z sieci łącznie','Combined grid imports')+' · '+number(imports/100)+' kWh'));
  if (imports) {
    const arc=el('div','');
    arc.className='arc';
    arc.setAttribute('aria-hidden','true');
    arc.style.setProperty('--sweep',180*covered/imports+'deg');
    chart.append(arc);
  }
  for (const [label,value] of [[t('Pokryte opustem','Covered by solar credit'),covered],[t('Pozostały pobór','Billable imports'),shortfall]]) {
    const item=el('p',label+' · '+number(value/100)+' kWh'+(imports?' ('+number(100*value/imports)+'%)':''));
    chart.append(item);
  }
  summary.append(info,chart);
}
seriesForm.onsubmit=event=>{
  event.preventDefault();
  const values=new FormData(seriesForm);
  const hundredths=key=>{
    const v=values.get(key).trim().replace(/\s/g,'').replace(',','.');
    return /^\d{1,9}(\.\d{1,2})?$/.test(v)?Math.round(Number(v)*100):NaN;
  };
  const entry={start:values.get('start'),end:values.get('end'),offset:hundredths('offset'),shortfall:hundredths('shortfall')};
  for (const field of ['generation','cost']) {
    if (values.get(field).trim()) entry[field]=hundredths(field);
  }
  const next=[...periods.filter(row=>row.start!==editing),entry].sort((a,b)=>a.start.localeCompare(b.start));
  seriesError=seriesCheck(next);
  if (!seriesError) {periods=next;saveSeries();clearEntry();}
  renderSeries(document.documentElement.lang);
};
document.getElementById('series-cancel').onclick=()=>{clearEntry();renderSeries(document.documentElement.lang);};
