const byId = id => document.getElementById(id);
const editor = byId('editor');
const bill = byId('bill');
let language = 'pl';
let result;
let errorKey;
const errors = {
  number: ['W każdym polu wpisz liczbę nieujemną z maksymalnie dwoma miejscami po przecinku.', 'Enter a positive number or zero in each field, with up to two decimal places.'],
  total: ['Sprawdź kwoty brutto. Koszt za okres musi obejmować koszt energii czynnej.', 'Check the gross totals. Period charges must include the energy charge.']
};
const example = {covered:1600, units:10000, remaining:0, settled:2000, energy:6000, total:24000};
function renderVisuals(data, pl, locale) {
  const {remaining, settled, energy, total} = data;
  const amount = value => value.toLocaleString(locale);
  const billed = data.units / 100;
  const hasCredit = data.covered !== null;
  const imports = billed + data.covered;
  const coverage = hasCredit && imports > 0 ? data.covered / imports : null;
  byId('coverage-track').hidden = coverage === null;
  byId('coverage-track').style.setProperty('--sweep', (coverage || 0)*180+'deg');
  byId('short-value').textContent = amount(billed)+' kWh';
  byId('covered-value').textContent = hasCredit ? amount(data.covered)+' kWh' : '—';
  if (!hasCredit) {
    byId('coverage-total').textContent = pl ? 'Aby zobaczyć udział opustu, wpisz „Ilość rozliczonej energii pobranej”.' : 'Enter “Ilość rozliczonej energii pobranej” to see the share covered.';
  } else if (coverage === null) {
    byId('coverage-total').textContent = pl ? 'Brak poboru z sieci w tym rozliczeniu.' : 'No grid imports in this settlement.';
  } else {
    const shareText = new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1}).format(coverage);
    byId('coverage-total').textContent = pl ? 'Z '+amount(imports)+' kWh pobranych z sieci opust pokrył '+shareText+'.' : 'Solar credit covered '+shareText+' of the '+amount(imports)+' kWh drawn from the grid.';
  }
  const knownFill = remaining !== null && (remaining === 0 || settled !== null);
  const combined = remaining + settled;
  byId('battery').classList.toggle('unknown', !knownFill);
  byId('fill').style.width = (knownFill && combined > 0 ? 100*remaining/combined : 0)+'%';
  byId('stock').textContent = remaining === null ? (pl ? 'Brak danych' : 'Balance unknown') : amount(remaining)+' kWh';
  let note;
  if (remaining === null) {
    note = pl ? 'Aby zobaczyć saldo, wpisz „Ilość pozostała do rozliczenia” z faktury.' : 'Enter the remaining export figure from your bill to see your balance.';
  } else if (remaining === 0) {
    note = pl ? 'Na koniec okresu nie zostały żadne kWh do przeniesienia.' : 'At the end of this period, there were no exported kWh to carry forward.';
  } else {
    note = pl ? 'Tyle oddanej energii zostało na koniec okresu, przed opustem.' : 'Exported energy left at period end, before the credit factor.';
    if (knownFill) note += pl ? ' Wypełnienie pokazuje część pozostałą z '+amount(combined)+' kWh w tabeli rozliczenia.' : ' The fill shows the share left from the '+amount(combined)+' kWh in the settlement table.';
    else note += pl ? ' Dodaj „Ilość rozliczona”, aby zobaczyć proporcję.' : ' Add settled exports to see the proportion.';
  }
  byId('stock-note').textContent = note;
  const share = total ? 100*energy/total : 0;
  byId('cost-bar').style.setProperty('--energy-share', share+'%');
  byId('cost-bar').hidden = total === 0;
  const percent = new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1});
  byId('energy-pct').textContent = total ? percent.format(energy/total) : '—';
  byId('fee-pct').textContent = total ? percent.format((total-energy)/total) : '—';
  let story;
  if (!total) story = pl ? 'Brak opłat za ten okres.' : 'No charges for this period.';
  else if (energy*2 === total) story = pl ? 'Połowa kosztu to energia czynna.' : 'Energy supply made up half the cost.';
  else if (energy*2 < total) story = pl ? 'Większość kosztu to dystrybucja i opłaty.' : 'Most of the cost came from distribution and fees.';
  else story = pl ? 'Większość kosztu to energia czynna.' : 'Energy supply made up most of the cost.';
  byId('cost-story').textContent = story;
}
function render() {
  const pl = language === 'pl';
  const locale = pl ? 'pl-PL' : 'en-GB';
  document.documentElement.lang = language;
  renderSeries(language);
  document.title = pl ? 'Bilans Prosumenta | Skąd ta dopłata?' : 'Bilans Prosumenta | Why the extra charge?';
  document.querySelector('.languages').setAttribute('aria-label', pl ? 'Język' : 'Language');
  document.querySelector('.close').setAttribute('aria-label', pl ? 'Zamknij' : 'Close');
  for (const button of document.querySelectorAll('[data-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
  for (const input of bill.querySelectorAll('input')) {
    input.placeholder = input.placeholder.replace(/[,.]/, pl ? ',' : '.');
  }
  byId('error').textContent = errorKey ? errors[errorKey][pl ? 0 : 1] : '';
  renderVisuals(result || example, pl, locale);
  byId('copy-invoice').hidden = !result;
  if (!result) return;
  const {units,energy,total,pay} = result;
  const format = cents => (cents / 100).toLocaleString(locale, {minimumFractionDigits:2, maximumFractionDigits:2});
  const money = cents => pl ? format(cents)+' zł' : 'PLN '+format(cents);
  byId('energy').textContent = format(energy);
  byId('fees').textContent = format(total-energy);
  byId('total').textContent = format(total);
  const quantity = (units/100).toLocaleString(locale);
  byId('kwh').textContent = pl ? 'Za '+quantity+' kWh po rozliczeniu opustu' : 'For '+quantity+' kWh after solar credits';
  byId('due').textContent = (pl ? 'Do zapłaty · ' : 'Amount due · ')+money(pay);
  const difference = money(Math.abs(total-pay));
  if (pay === total) {
    byId('reason').textContent = pl ? 'Kwota do zapłaty odpowiada kosztowi brutto za okres rozliczeniowy.' : 'Your amount due matches the gross period charges.';
  } else {
    byId('reason').textContent = pl
      ? 'Kwota do zapłaty jest o '+difference+(pay<total?' niższa':' wyższa')+' niż koszt za okres. W rozliczeniu finansowym na pierwszej stronie sprawdź nadpłaty, wcześniejsze prognozy i korekty.'
      : 'The amount due is '+difference+(pay<total?' lower':' higher')+' than the period charges. Check the front-page financial summary for credits, earlier forecasts or other adjustments.';
  }
  byId('mode').textContent = pl ? 'Moja faktura' : 'My invoice';
  byId('period').textContent = pl ? 'Twoje dane' : 'Your figures';
}
try { if (localStorage.getItem('gridnote-language') === 'en') language = 'en'; } catch {}
for (const button of document.querySelectorAll('[data-language]')) {
  button.onclick = () => {
    language = button.dataset.language;
    try { localStorage.setItem('gridnote-language', language); } catch {}
    render();
  };
}
bill.addEventListener('submit', event => {
  event.preventDefault();
  const values = ['units','supply','gross','pay'].map(key => bill.elements[key].value.trim().replace(/\s/g,'').replace(',','.'));
  if (!values.every(value => /^\d{1,9}([.]\d{1,2})?$/.test(value))) {
    errorKey = 'number';
    render();
    return;
  }
  const [units,energy,total,pay] = values.map(value => Math.round(Number(value)*100));
  if (energy > total) {
    errorKey = 'total';
    render();
    return;
  }
  const storage = ['remaining','settled','covered'].map(key => bill.elements[key].value.trim().replace(/\s/g,'').replace(',','.'));
  if (!storage.every(value => !value || /^\d{1,9}([.]\d{1,2})?$/.test(value))) {
    errorKey = 'number';
    byId('storage-input').open = true;
    render();
    return;
  }
  const [remaining,settled,covered] = storage.map(value => value === '' ? null : Number(value));
  errorKey = undefined;
  result = {units,energy,total,pay,remaining,settled,covered};
  render();
  editor.close();
  byId('breakdown').scrollIntoView();
});
byId('copy-invoice').onclick = () => {
  clearEntry();
  seriesForm.elements.offset.value = result.covered ?? '';
  seriesForm.elements.shortfall.value = result.units / 100;
  seriesForm.elements.cost.value = result.energy / 100;
  renderSeries(language);
  seriesForm.elements.start.focus();
};
byId('restore').onclick = () => location.reload();
render();
