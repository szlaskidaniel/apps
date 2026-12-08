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
    if (![row.offset,row.shortfall,...['generation','cost','gross','pay','remaining','settled'].map(k=>row[k] ?? 0)].every(n=>Number.isSafeInteger(n) && n>=0)) return 'number';
    if (i && (sorted[i-1].end > row.start || sorted[i-1].start === row.start)) return 'overlap';
  }
  return '';
}
if (!Array.isArray(periods) || periods.some(row=>!row || typeof row.start!=='string') || seriesCheck(periods)) periods=[];
const extras=['generation','cost','gross','pay','remaining','settled'];
const get=id=>document.getElementById(id);
let step=periods.length?0:1;
let lang='pl';
try {if(localStorage.getItem('gridnote-language')==='en')lang='en';} catch {}
function showStep(next) {
  step=next;
  seriesError='';
  renderSeries(lang);
  const target=next?seriesForm.querySelector('fieldset:not([hidden]) input'):get('report').querySelector('h2');
  target.tabIndex=next?0:-1;
  target.focus();
}
function editInvoice(row, next=1) {
  editing=row.start;
  for(const name of ['start','end']) seriesForm.elements[name].value=row[name];
  for(const name of ['offset','shortfall',...extras]) seriesForm.elements[name].value=row[name]==null?'':row[name]/100;
  showStep(next);
}
function saveSeries() {
  try {sessionStorage.setItem(seriesKey,JSON.stringify(periods));} catch {}
}
function clearEntry() {
  editing=null;
  seriesError='';
  seriesForm.reset();
  seriesForm.querySelector('details').open=false;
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
    cost:t('Koszt okresu musi obejmować koszt energii czynnej.','Period charges must include the energy supply charge.'),
    number:t('Wpisz wartości nieujemne z maksymalnie dwoma miejscami po przecinku.','Enter nonnegative values with up to two decimal places.')
  };
  document.getElementById('series-error').textContent=errors[seriesError] || '';
  const isReport=step===0;
  seriesForm.hidden=isReport;
  get('report').hidden=!isReport;
  get('step-label').textContent=t('Krok ','Step ')+step+t(' z 3',' of 3')+' · '+(editing ? editing+' – '+periods.find(row=>row.start===editing)?.end : t('Faktura ','Invoice ')+(periods.length+1));
  for(const group of seriesForm.querySelectorAll('fieldset'))group.hidden=Number(group.dataset.step)!==step;
  get('back').hidden=step<=1;
  get('advance').hidden=step===3;
  get('finish').hidden=step!==3;
  get('another').hidden=step!==3;
  get('cancel').hidden=!periods.length;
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
    edit.onclick=()=>editInvoice(row);
    remove.onclick=()=>{periods=periods.filter(p=>p!==row);clearEntry();saveSeries();showStep(periods.length?0:1);};
    if(row.gross!=null && row.cost!=null){
      entry.append(el('p',t('Energia czynna','Energy supply')+' · '+number(row.cost/100)+' PLN / '+t('Dystrybucja i opłaty','Distribution and fees')+' · '+number((row.gross-row.cost)/100)+' PLN'));
      if(row.gross>0){
        const bar=el('div','');bar.className='invoice-cost-bar';
        bar.style.setProperty('--energy-share',100*row.cost/row.gross+'%');entry.append(bar);
      }
    } else if(row.gross!=null) entry.append(el('p',t('Koszt okresu','Period charges')+' · '+number(row.gross/100)+' PLN'));
    if(row.pay!=null)entry.append(el('strong',t('Do zapłaty','Amount due')+' · '+number(row.pay/100)+' PLN'));
    if(row.remaining!=null){
      entry.append(el('p',t('Magazyn na koniec okresu','Closing export balance')+' · '+number(row.remaining/100)+' kWh'));
      if(row.remaining===0 || row.settled!=null){
        const battery=el('div',''),fill=el('div','');
        battery.className='battery';fill.className='stock-fill';
        fill.style.width=(row.remaining?100*row.remaining/(row.remaining+row.settled):0)+'%';
        battery.append(fill);entry.append(battery);
      }
    }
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
    const line=el('p',label+' · '+(known.length ? number(known.reduce((sum,row)=>sum+row[field],0)/100)+' '+unit : t('Nie podano','Not entered')));
    if(known.length<periods.length){
      if(known.length)line.append(' '+t('(suma częściowa)','(partial total)'));
      const missing=periods.find(row=>row[field]==null);
      const add=el('button',t('Uzupełnij','Add value'));
      add.className='inline-edit';
      add.onclick=()=>{editInvoice(missing,3);seriesForm.elements[field].focus();};
      line.append(' ',add);
    }
    info.append(line);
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
  for (const field of (step===3?extras:[])) {
    if (values.get(field).trim()) entry[field]=hundredths(field);
  }
  if(step===1){entry.offset=0;entry.shortfall=0;}
  const next=[...periods.filter(row=>row.start!==editing),entry].sort((a,b)=>a.start.localeCompare(b.start));
  seriesError=seriesCheck(next);
  if(!seriesError && entry.cost!=null && entry.gross!=null && entry.cost>entry.gross)seriesError='cost';
  if(seriesError){renderSeries(lang);return;}
  if(step<3){showStep(step+1);return;}
  periods=next;saveSeries();clearEntry();showStep(event.submitter?.id==='another'?1:0);
};
get('back').onclick=()=>showStep(step-1);
get('cancel').onclick=()=>{clearEntry();showStep(0);};
get('add').onclick=()=>{clearEntry();showStep(1);};
function applyLanguage() {
  document.documentElement.lang=lang;
  document.title=lang==='pl'?'Gridnote | Rozliczenie energii':'Gridnote | Solar settlement';
  for(const button of document.querySelectorAll('[data-language]')){
    button.setAttribute('aria-pressed',String(button.dataset.language===lang));
    button.onclick=()=>{
      lang=button.dataset.language;
      try{localStorage.setItem('gridnote-language',lang);}catch{}
      applyLanguage();
    };
  }
  renderSeries(lang);
}
applyLanguage();
