export const schemas={
 accounts:{sheet:'Contas',label:'Contas',fields:{id:'ID',name:'Nome',initialBalance:'Saldo inicial',openingDate:'Data inicial',active:'Ativa'}},
 categories:{sheet:'Categorias',label:'Categorias',fields:{id:'ID',name:'Nome',type:'Tipo',active:'Ativa'}},
 events:{sheet:'Eventos',label:'Eventos',fields:{id:'ID',name:'Nome',date:'Data',target:'Meta de arrecadação',budget:'Orçamento',notes:'Observações',active:'Ativo'}},
 budgets:{sheet:'Orcamentos',label:'Orçamentos',fields:{id:'ID',month:'Mês',categoryId:'ID categoria',amount:'Valor previsto',notes:'Observações',active:'Ativo'}},
 reimbursements:{sheet:'Reembolsos',label:'Reembolsos',fields:{id:'ID',person:'Solicitante',description:'Descrição',date:'Data',amount:'Valor',status:'Situação',eventId:'ID evento',receipt:'Comprovante',notes:'Observações'}},
 transactions:{sheet:'Lancamentos',label:'Lançamentos',fields:{id:'ID',date:'Data de caixa',dueDate:'Vencimento',type:'Tipo',categoryId:'ID categoria',description:'Descrição',amount:'Valor',status:'Situação',accountId:'ID conta',destinationId:'ID conta destino',eventId:'ID evento',person:'Pessoa / fornecedor',method:'Meio',receipt:'Comprovante',reimbursementId:'ID reembolso',notes:'Observações'}}
};
export const metaFields={version:'Versão',createdAt:'Criado em',updatedAt:'Atualizado em',createdBy:'Criado por',updatedBy:'Atualizado por'};
export const emptyBase=()=>Object.fromEntries(Object.keys(schemas).map(k=>[k,[]]));
export const money=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(v)||0);
export const cents=v=>Math.round((Number(v)||0)*100);
export const isoToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function eventReferenceDate(row,fallback=''){if(row.date)return row.date;const timestamp=row.createdAt?Date.parse(row.createdAt):NaN;return Number.isNaN(timestamp)?fallback:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(timestamp));}
export function validDate(v){return /^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;}
const amountFields=new Set(['amount','initialBalance','target','budget']);
export function normalize(entity,input){
 const out={};for(const key of Object.keys(schemas[entity].fields)){let v=input[key]??'';if(amountFields.has(key)){if(v==='')v=0;else if(typeof v==='string')v=Number(v.replace(/R\$\s*/g,'').replace(/\s/g,'').replace(/^(.*),(\d{1,2})$/,(m,a,b)=>a.replace(/\./g,'')+'.'+b));else v=Number(v);}else if(key==='active'){v=v===''?true:![false,'false','Não','não',0,'0'].includes(v)}else{v=String(v).trim()}out[key]=v}return out;
}
export function validateBase(base){const errors=[];
 const ref=(entity,id)=>!id||base[entity].some(x=>x.id===id);
 for(const [entity,rows] of Object.entries(base)){if(!schemas[entity])continue;const seen=new Set();for(const [i,r] of rows.entries()){
  const fail=m=>errors.push(`${schemas[entity].label}, linha ${i+2}: ${m}`);
  if(!r.id||r.id.length>100||!/^[\w.-]+$/.test(r.id))fail('ID inválido.');if(seen.has(r.id))fail('ID repetido.');seen.add(r.id);
  for(const [k,v] of Object.entries(r)){if(typeof v==='string'&&v.length>2000)fail('Texto maior que 2.000 caracteres.');if(amountFields.has(k)&&(!Number.isFinite(v)||Math.abs(v)>1e9||Math.abs(cents(v)/100-v)>0.00001))fail('Valor inválido; use até duas casas decimais.');if(['date','dueDate','openingDate'].includes(k)&&v&&!validDate(v))fail('Data inválida.');}
  if(['accounts','categories','events'].includes(entity)&&!r.name)fail('Informe o nome.');
  if(entity==='events'&&(r.target<0||r.budget<0))fail('Meta e orçamento não podem ser negativos.');
  if(entity==='accounts'&&!validDate(r.openingDate))fail('Informe a data do saldo inicial.');
  if(entity==='categories'&&!['Entrada','Saída'].includes(r.type))fail('Tipo deve ser Entrada ou Saída.');
  if(entity==='budgets'){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month))fail('Mês inválido.');if(!r.categoryId||!ref('categories',r.categoryId))fail('Categoria não encontrada.');if(!(r.amount>=0))fail('Valor deve ser positivo.');}
  if(entity==='transactions'){
   if(!['Entrada','Saída','Transferência'].includes(r.type))fail('Tipo inválido.');if(!['Confirmado','Previsto','Cancelado'].includes(r.status))fail('Situação inválida.');
   if(!r.description||!(r.amount>0)||!r.accountId)fail('Preencha descrição, valor positivo e conta.');
   if(r.status==='Confirmado'&&!validDate(r.date))fail('Informe a data de caixa.');if(r.status==='Previsto'&&!validDate(r.dueDate))fail('Informe o vencimento.');
   if(!ref('accounts',r.accountId)||!ref('accounts',r.destinationId))fail('Conta não encontrada.');
   if(r.type==='Transferência'&&(!r.destinationId||r.destinationId===r.accountId))fail('Escolha uma conta de destino diferente.');
   if(r.type!=='Transferência'&&r.destinationId)fail('Conta destino é exclusiva de transferências.');
   if(r.type!=='Transferência'&&(!r.categoryId||!ref('categories',r.categoryId)))fail('Categoria não encontrada.');
   const cat=base.categories.find(c=>c.id===r.categoryId);if(cat&&r.type!=='Transferência'&&cat.type!==r.type)fail('Categoria incompatível com o tipo.');
   if(!ref('events',r.eventId)||!ref('reimbursements',r.reimbursementId))fail('Evento ou reembolso não encontrado.');
   if(r.receipt&&!/^https:\/\//.test(r.receipt))fail('Comprovante deve ser um endereço HTTPS.');
   if(r.reimbursementId){const reimb=base.reimbursements.find(x=>x.id===r.reimbursementId);if(r.type!=='Saída')fail('Reembolso deve estar ligado a uma saída.');if(reimb&&cents(reimb.amount)!==cents(r.amount))fail('Valor diferente do pedido de reembolso.');}
   const origin=base.accounts.find(x=>x.id===r.accountId),dest=base.accounts.find(x=>x.id===r.destinationId);if(r.status==='Confirmado'&&[origin,dest].some(a=>a&&r.date<a.openingDate))fail('Data anterior ao saldo inicial da conta.');
  }
  if(entity==='reimbursements'){if(!r.person||!r.description||!(r.amount>0)||!validDate(r.date))fail('Preencha solicitante, descrição, data e valor positivo.');if(!['Solicitado','Aprovado','Recusado'].includes(r.status))fail('Situação inválida.');if(!ref('events',r.eventId))fail('Evento não encontrado.');if(r.receipt&&!/^https:\/\//.test(r.receipt))fail('Comprovante deve ser HTTPS.');}
 }}
 const paid=new Set();for(const t of base.transactions.filter(t=>t.reimbursementId&&t.status!=='Cancelado')){if(paid.has(t.reimbursementId))errors.push('Um reembolso não pode ter dois lançamentos ativos.');paid.add(t.reimbursementId);const r=base.reimbursements.find(r=>r.id===t.reimbursementId);if(r&&r.status!=='Aprovado')errors.push('Aprove o reembolso antes de vincular o pagamento.');}
 const budgets=new Set();for(const b of base.budgets.filter(x=>x.active)){const k=b.month+b.categoryId;if(budgets.has(k))errors.push('Já existe orçamento ativo para esta categoria e mês.');budgets.add(k);}
 return [...new Set(errors)];
}
export function report(base,from,to){
 const all=base.transactions.filter(t=>t.status==='Confirmado');const filtered=all.filter(t=>t.date>=from&&t.date<=to);const sum=(rows,type)=>rows.filter(x=>x.type===type).reduce((s,x)=>s+cents(x.amount),0);
 const income=sum(filtered,'Entrada'),expense=sum(filtered,'Saída');
 const accounts=base.accounts.map(a=>{let balance=cents(a.initialBalance);if(a.openingDate>to)return {...a,balance:0};for(const t of all.filter(t=>t.date<=to&&t.date>=a.openingDate)){if(t.type==='Entrada'&&t.accountId===a.id)balance+=cents(t.amount);if(t.type==='Saída'&&t.accountId===a.id)balance-=cents(t.amount);if(t.type==='Transferência'){if(t.accountId===a.id)balance-=cents(t.amount);if(t.destinationId===a.id)balance+=cents(t.amount);}}return{id:a.id,name:a.name,balance:balance/100,active:a.active}});
 const categories=base.categories.filter(c=>c.type==='Saída').map(c=>({id:c.id,name:c.name,amount:sum(filtered.filter(t=>t.categoryId===c.id),'Saída')/100})).filter(c=>c.amount>0).sort((a,b)=>b.amount-a.amount);
 const monthKeys=[];let d=new Date(from+'T12:00:00Z');d.setUTCDate(1);while(d.toISOString().slice(0,10)<=to&&monthKeys.length<120){monthKeys.push(d.toISOString().slice(0,7));d.setUTCMonth(d.getUTCMonth()+1)}
 const series=monthKeys.map(month=>({month,income:sum(filtered.filter(t=>t.date.startsWith(month)),'Entrada')/100,expense:sum(filtered.filter(t=>t.date.startsWith(month)),'Saída')/100}));
 const eventMovements=new Map();for(const t of filtered){if(t.eventId&&['Entrada','Saída'].includes(t.type)){const ts=eventMovements.get(t.eventId)||[];ts.push(t);eventMovements.set(t.eventId,ts)}}
 const events=base.events.filter(e=>e.active).flatMap(e=>{const ts=eventMovements.get(e.id)||[],eventDate=eventReferenceDate(e),dateInPeriod=Boolean(eventDate)&&eventDate>=from&&eventDate<=to;if(!dateInPeriod&&!ts.length)return[];return[{id:e.id,name:e.name,date:e.date,target:e.target,budget:e.budget,outsidePeriod:!dateInPeriod,income:sum(ts,'Entrada')/100,expense:sum(ts,'Saída')/100}]});
 const budgets=base.budgets.filter(b=>b.active&&b.month>=from.slice(0,7)&&b.month<=to.slice(0,7)).map(b=>{const c=base.categories.find(c=>c.id===b.categoryId);const actual=sum(filtered.filter(t=>t.categoryId===b.categoryId&&t.date.startsWith(b.month)),c?.type)/100;return{id:b.id,month:b.month,name:c?.name||'Categoria',type:c?.type,amount:b.amount,actual}});
 const pending=base.transactions.filter(t=>t.status==='Previsto'&&t.dueDate>=from&&t.dueDate<=to);const reimb=base.reimbursements.filter(r=>['Solicitado','Aprovado'].includes(r.status)&&!all.some(t=>t.reimbursementId===r.id));
 return{from,to,income:income/100,expense:expense/100,result:(income-expense)/100,balance:accounts.reduce((s,a)=>s+cents(a.balance),0)/100,accounts,categories,series,events,budgets,count:filtered.filter(t=>t.type!=='Transferência').length,pendingIncome:sum(pending,'Entrada')/100,pendingExpense:sum(pending,'Saída')/100,pendingReimbursements:reimb.reduce((s,r)=>s+cents(r.amount),0)/100};
}
export function newId(){if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();const bytes=globalThis.crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const hex=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');}
export function planImport(current,incoming,mode='missing',makeId=newId){
 const candidate=structuredClone(current);const changes=[];const stats={created:0,updated:0,unchanged:0,skipped:0};const errors=[];
 if(!['missing','update'].includes(mode))throw Error('Modo de importação inválido.');
 for(const entity of Object.keys(schemas)){const seen=new Set();for(const raw of incoming[entity]||[]){const row=normalize(entity,raw);if(!row.id)row.id=makeId();if(seen.has(row.id))errors.push(`${schemas[entity].label}: ID ${row.id} repetido no arquivo.`);seen.add(row.id);const existing=current[entity].find(r=>r.id===row.id);if(!existing){candidate[entity].push(row);changes.push({entity,row,kind:'created'});stats.created++;}else if(JSON.stringify(normalize(entity,existing))===JSON.stringify(row)){stats.unchanged++;}else if(mode==='missing'){stats.skipped++;}else{Object.assign(candidate[entity].find(r=>r.id===row.id),row);changes.push({entity,row,kind:'updated',before:existing});stats.updated++;}}}
 return{candidate,changes,stats,errors:[...errors,...validateBase(candidate)]};
}

