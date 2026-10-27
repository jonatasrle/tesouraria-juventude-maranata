import {cents} from './domain.mjs';

export const searchKey=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g,' ');

// Suggestions are derived from the loaded records; existing data is never rewritten.
export function rankSuggestions(records,field){
 const groups=new Map();
 for(const row of records){
  const value=String(row[field]??'').trim().replace(/\s+/g,' '),key=searchKey(value);
  if(!key)continue;
  const group=groups.get(key)||{key,count:0,variants:new Map()};
  group.count++;group.variants.set(value,(group.variants.get(value)||0)+1);groups.set(key,group);
 }
 return [...groups.values()].map(group=>({key:group.key,count:group.count,value:[...group.variants].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'))[0][0]}))
  .sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value,'pt-BR'));
}

export function matchingSuggestions(suggestions,value,limit=6){
 const query=searchKey(value);
 return suggestions.filter(s=>s.key!==query&&s.key.includes(query)).slice(0,limit);
}

export function filterTransactions(base,{q='',type='',status='',eventId='',from='',to=''}={}){
 const query=searchKey(q),categories=new Map(base.categories.map(c=>[c.id,c.name]));
 return base.transactions.filter(t=>searchKey([t.description,t.person,t.id,categories.get(t.categoryId)].join(' ')).includes(query)
  &&(!type||t.type===type)&&(!status||t.status===status)&&(!eventId||t.eventId===eventId)
  &&(!from||(t.date||t.dueDate)>=from)&&(!to||(t.date||t.dueDate)<=to))
  .sort((a,b)=>(b.date||b.dueDate||'').localeCompare(a.date||a.dueDate||''));
}

export function toggleSelection(current,ids,checked){
 const next=new Set(current);
 for(const id of ids){if(checked)next.add(id);else next.delete(id)}
 return next;
}

// Every selected value counts, including predicted/cancelled records. This is not a cash balance.
export function summarizeSelection(rows,selectedIds){
 const total={count:0,income:0,expense:0,transfer:0,balance:0,predicted:0,cancelled:0};
 for(const row of rows){
  if(!selectedIds.has(row.id))continue;
  total.count++;
  const field={'Entrada':'income','Saída':'expense','Transferência':'transfer'}[row.type];
  if(field)total[field]+=cents(row.amount);
  if(row.status==='Previsto')total.predicted++;
  if(row.status==='Cancelado')total.cancelled++;
 }
 total.balance=(total.income-total.expense)/100;
 for(const field of ['income','expense','transfer'])total[field]/=100;
 return total;
}
