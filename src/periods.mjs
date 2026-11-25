import {eventReferenceDate} from './domain.mjs';

export function yearPeriod(date){
 const year=date.slice(0,4);
 return {from:year+'-01-01',to:year+'-12-31'};
}

export function periodPresets(today,{fullPeriods=false}={}){
 const year=Number(today.slice(0,4)),month=Number(today.slice(5,7));
 const monthEnd=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
 return [
  ['Ano atual',{from:year+'-01-01',to:fullPeriods?year+'-12-31':today}],
  ['Este mês',{from:today.slice(0,7)+'-01',to:fullPeriods?monthEnd:today}],
  ['Ano anterior',{from:(year-1)+'-01-01',to:(year-1)+'-12-31'}]
 ];
}

// Reveal the saved event without changing any dates or records in the database.
export function eventPeriodAfterSave(row,period,today){
 const date=eventReferenceDate(row,today);
 return date>=period.from&&date<=period.to?period:yearPeriod(date);
}
