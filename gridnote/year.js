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
  const caption=el('small',heading+' · '+date(first)+' – '+date(last));
  if(days<span) caption.append(' · '+number(span-days)+t(' dni bez faktury',' days without an invoice'));
  function optionalTotal(field) {
    const known=periods.filter(row=>row[field]!=null);
    if (!known.length) return null;
    const partial=known.length<periods.length?t(' (suma częściowa)',' (partial total)'):'';
    return number(known.reduce((sum,row)=>sum+row[field],0)/100)+(field==='cost'?t(' zł',' PLN'):' kWh')+partial;
  }
  function offerMissing(field,label,card) {
    const missing=periods.find(row=>row[field]==null);
    if (!missing) return;
    const button=el('button',label);
    button.className='inline-edit';
    button.onclick=()=>{editInvoice(missing,3);seriesForm.elements[field].focus();};
    card.append(button);
  }
  const panel=el('section','');
  panel.className='purchase-hero';
  const message=el('div','');
  message.append(el('h3',t('Trzeba było kupić','You had to buy')),
    el('strong',number(shortfall/100)+' kWh'),
    el('p',t('Tyle zabrakło po rozliczeniu opustu.','This was your shortfall after solar credit.')));
  const house=document.createElement('img');
  house.src='gridnote/solar-home.webp';
  house.alt='';
  house.width=800;
  house.height=533;
  panel.append(message,house);
  const facts=el('div','');
  facts.className='energy-facts';
  const values=[
    [t('Produkcja paneli','Panel generation'),optionalTotal('generation')??t('Nie podano','Not entered')],
    [t('Pobór z sieci','Grid imports'),number((covered+shortfall)/100)+' kWh'],
    [t('Pokryte opustem','Covered by solar credit'),number(covered/100)+' kWh']
  ];
  for (const [label,value] of values) {
    const fact=el('div','');
    fact.append(el('span',label),el('strong',value));
    facts.append(fact);
  }
  offerMissing('generation',t('Dodaj produkcję','Add generation'),facts.firstChild);
  const cost=optionalTotal('cost');
  const costLine=el('small',cost?t('Koszt samej energii: ','Energy supply charge: ')+cost:'');
  offerMissing('cost',t('Dodaj koszt energii','Add energy charge'),costLine);
  summary.append(panel,facts,costLine,caption);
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
  document.title=lang==='pl'?'Bilans Prosumenta – kalkulator rozliczenia fotowoltaiki PGE':'Bilans Prosumenta – PGE solar bill calculator';
  const description=document.querySelector('meta[name=description]');
  description.content=description.dataset[lang];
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
