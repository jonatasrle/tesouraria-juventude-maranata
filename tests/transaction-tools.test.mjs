import test from 'node:test';
import assert from 'node:assert/strict';
import {rankSuggestions,matchingSuggestions,filterTransactions,toggleSelection,summarizeSelection} from '../src/transaction-tools.mjs';
import {fixture,tx} from './fixtures.mjs';

test('suggestions group accents, case and spaces without changing existing records',()=>{
 const rows=[{person:' João  Silva '},{person:'JOAO SILVA'},{person:'João Silva'},{person:'Maria'},{person:''},{}];
 const before=structuredClone(rows),ranked=rankSuggestions(rows,'person');
 assert.equal(ranked.length,2);assert.equal(ranked[0].value,'João Silva');assert.equal(ranked[0].count,3);
 assert.equal(matchingSuggestions(ranked,'joa')[0].value,'João Silva');
 assert.equal(matchingSuggestions(ranked,'joao silva').length,0);
 assert.deepEqual(rows,before);
});

test('descriptions are ranked by frequency and suggestions are limited and optional',()=>{
 const ranked=rankSuggestions([{description:'Parcela'},{description:'Oferta'},{description:'Parcela'},...Array.from({length:10},(_,i)=>({description:`Outra ${i}`}))],'description');
 assert.equal(ranked[0].value,'Parcela');assert.equal(matchingSuggestions(ranked,'').length,6);
 assert.deepEqual(matchingSuggestions(ranked,'texto novo livre'),[]);
});

test('search finds a person without accents and combines event, dates, type and status',()=>{
 const base=fixture();base.transactions=[tx({id:'a',person:'João Silva',eventId:'retiro'}),tx({id:'b',person:'João Silva',eventId:'outro'}),tx({id:'c',person:'Maria',eventId:'retiro'})];
 const before=structuredClone(base);
 assert.deepEqual(filterTransactions(base,{q:'  JOAO  ',eventId:'retiro',type:'Entrada',status:'Confirmado',from:'2026-01-01',to:'2026-12-31'}).map(r=>r.id),['a']);
 assert.equal(filterTransactions(base,{q:'oferta'}).length,3);
 assert.deepEqual(base,before);
});

test('selection survives pagination, page deselection preserves other pages, and clear is explicit',()=>{
 const rows=Array.from({length:17},(_,i)=>tx({id:String(i),amount:0.10}));
 let selected=toggleSelection(new Set(),rows.slice(0,15).map(r=>r.id),true);
 selected=toggleSelection(selected,rows.slice(15).map(r=>r.id),true);
 assert.equal(summarizeSelection(rows,selected).income,1.70);
 selected=toggleSelection(selected,rows.slice(15).map(r=>r.id),false);
 assert.equal(summarizeSelection(rows,selected).count,15);
 assert.equal(summarizeSelection(rows,new Set()).count,0);
});

test('selected totals use cents, separate transfers and disclose predicted/cancelled records',()=>{
 const rows=[tx({id:'a',amount:0.10}),tx({id:'b',amount:0.20,status:'Previsto'}),tx({id:'c',type:'Saída',amount:0.15,status:'Cancelado'}),tx({id:'d',type:'Transferência',amount:70}),tx({id:'unselected',amount:900})];
 const selected=new Set(['a','b','c','d','missing']);
 assert.deepEqual(summarizeSelection(rows,selected),{count:4,income:0.30,expense:0.15,transfer:70,balance:0.15,predicted:1,cancelled:1});
 // An edited or removed record is read from the current dataset, never a stale amount.
 rows[0].amount=1.10;assert.equal(summarizeSelection(rows,selected).income,1.30);
 assert.equal(summarizeSelection(rows.slice(1),selected).count,3);
});
