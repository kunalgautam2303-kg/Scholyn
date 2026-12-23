// Pure planning helpers. Amounts are INR, never admissions/visa decisions.
export const LAKH = 100000;
export const bounded = (value, low, high, fallback = low) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : fallback;
};
const amount = v => bounded(v, 0, 1e9);
export const fieldMatches = (fields, field) => {
  if (!field || field === "all") return true;
  const synonyms = {
    "Computer Science": /computer|software|information technology|\bit\b|data science|data analytics|artificial intelligence|cyber/,
    Computer: /computer|software|information technology|\bit\b|data science|artificial intelligence|cyber/,
    Business: /business|management|mba|entrepreneur|commerce/,
    Engineering: /engineer|automotive|renewable energy/,
    Design: /design|fashion|architecture|visual|media|creative/,
    Finance: /finance|financial|account|economics|commerce/,
    Health: /health|medicine|medical|nursing|pharm|life science|biomedical/,
    Data: /data|artificial intelligence|analytics/
  };
  const match = synonyms[field];
  return fields.some(f => match ? match.test(f.toLowerCase()) : f.toLowerCase().includes(field.toLowerCase()));
};
export const annualBaseline = c => c.annualTuitionInr + 12 * c.monthlyLivingInr;
export function findDestinations(countries, field, budget) {
  const limit = budget === "under-15" ? 15 * LAKH : budget === "15-30" ? 30 * LAKH : Infinity;
  const fieldRows = countries.filter(c => fieldMatches(c.fields,field)).map(c => ({ c, annual: annualBaseline(c) })).sort((a,b)=>a.annual-b.annual);
  const matches = fieldRows.filter(row=>row.annual<=limit);
  return { matches, alternatives: fieldRows.filter(row=>row.annual>limit), limit };
}
// Estimate with fractional final year, 5% annual growth and 10% reserve as editable assumptions.
export function estimateCost({duration,tuition,living,oneOff,available,inflation=5,buffer=10,rate=10.5,years=10}) {
  duration = bounded(duration,0.5,8,1);
  tuition=amount(tuition); living=amount(living); oneOff=amount(oneOff); available=amount(available);
  inflation=bounded(inflation,0,20,5); buffer=bounded(buffer,0,50,10);
  rate=bounded(rate,0,25,10.5); years=bounded(years,1,30,10);
  let tuitionTotal=0, livingTotal=0;
  for(let y=0;y<Math.ceil(duration);y++){
    const multiplier=(1+inflation/100)**y * Math.min(1,duration-y);
    tuitionTotal+=tuition*multiplier;
    livingTotal+=12*living*multiplier;
  }
  const subtotal=tuitionTotal+livingTotal+oneOff;
  const reserve=subtotal*buffer/100;
  const total=subtotal+reserve;
  const firstBase=(tuition+12*living)*Math.min(duration,1)+oneOff;
  const firstYear=firstBase*(1+buffer/100);
  const gap=Math.max(0,total-available);
  const months=Math.round(years*12), r=rate/1200;
  const emi=gap===0?0:r===0?gap/months:gap*r/(1-(1+r)**(-months));
  return { duration,tuition,living,oneOff,available,inflation,buffer,rate,years,tuitionTotal,livingTotal,subtotal,reserve,total,firstYear,gap,emi,repayTotal:emi*months };
}
// Section 394: the estimate is the increase in the chargeable amount for this
// education transfer after prior LRS transfers. No collection on a qualifying
// education-loan remittance (confirmed by bank). This is not tax advice.
export function estimateTcs({transfer,prior=0,qualifyingLoan=0}) {
  transfer=amount(transfer); prior=amount(prior); qualifyingLoan=Math.min(amount(qualifyingLoan),transfer);
  const personal=transfer-qualifyingLoan;
  // The unused threshold is per eligible remitter. Loan/remittance classification
  // and mixed-purpose aggregation must be confirmed by the authorised dealer.
  const thresholdLeft=Math.max(0,10*LAKH-prior);
  return {transfer,prior,qualifyingLoan,personal,thresholdLeft,taxable:Math.max(0,personal-thresholdLeft),tcs:Math.round(Math.max(0,personal-thresholdLeft)*0.02)};
}
export function germanGrade(score,max,pass) {
  score=Number(score);max=Number(max);pass=Number(pass);
  if (![score,max,pass].every(Number.isFinite)||max<=pass||score>max||score<pass||pass<0) return null;
  return 1+3*(max-score)/(max-pass);
}
// ETS 2026 total-score concordance; Pearson July 2025 overall score guide.
// These are comparison ranges, not interchangeable entry scores.
export const englishComparison = Object.freeze({
  "5.5": {toefl:"3.5",pte:"39–46"},
  "6.0": {toefl:"4",pte:"47–54"},
  "6.5": {toefl:"4.5",pte:"55–62"},
  "7.0": {toefl:"5",pte:"63–70"},
  "7.5": {toefl:"5.5",pte:"71–78"},
  "8.0": {toefl:"6",pte:"79–85"}
});
