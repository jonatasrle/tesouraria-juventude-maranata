import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,report} from '../src/domain.mjs';
import {fixture,tx} from './fixtures.mjs';

const event=(id,date,extra={})=>normalize('events',{id,name:id,date,target:600,budget:400,active:true,...extra});

test('events follow their dates with inclusive bounds, even with no financial movements',()=>{
 const base=fixture();base.events=[event('before','2025-12-31'),event('start','2026-01-01'),event('end','2026-12-31'),event('after','2027-01-01'),event('archived','2026-05-01',{active:false})];
 const before=structuredClone(base),result=report(base,'2026-01-01','2026-12-31');
 assert.deepEqual(result.events.map(e=>e.id),['start','end']);
 for(const e of result.events){assert.equal(e.outsidePeriod,false);assert.equal(e.income,0);assert.equal(e.expense,0);assert.equal(e.target,600);assert.equal(e.budget,400)}
 assert.deepEqual(base,before);
});

test('a future event appears for advance receipts or expenses, summing only the selected period',()=>{
 const base=fixture();base.events=[event('future','2026-11-07'),event('expense-only','2027-01-10')];
 base.transactions=[tx({id:'advance',eventId:'future',date:'2025-12-10',amount:100}),tx({id:'expense',eventId:'future',date:'2025-12-20',type:'Saída',categoryId:'saida',amount:30}),tx({id:'later',eventId:'future',date:'2026-10-01',amount:200}),tx({id:'expense-only',eventId:'expense-only',date:'2025-12-25',type:'Saída',categoryId:'saida',amount:15})];
 const old=report(base,'2025-01-01','2025-12-31');
 assert.deepEqual(old.events.map(e=>e.id),['future','expense-only']);
 assert.deepEqual(old.events.map(e=>[e.outsidePeriod,e.income,e.expense]),[[true,100,30],[true,0,15]]);
 const current=report(base,'2026-01-01','2026-12-31');
 assert.deepEqual(current.events.map(e=>[e.id,e.outsidePeriod,e.income,e.expense]),[['future',false,200,0]]);
 assert.equal(old.income,100);assert.equal(old.expense,45);
});

test('a past event may appear for a later payment; undated events need confirmed movements',()=>{
 const base=fixture();base.events=[event('past','2025-12-15'),event('undated',''),event('empty','')];
 base.transactions=[tx({id:'payment',eventId:'past',date:'2026-01-02'}),tx({id:'undated-payment',eventId:'undated',date:'2026-01-03'})];
 const result=report(base,'2026-01-01','2026-01-31');
 assert.deepEqual(result.events.map(e=>[e.id,e.outsidePeriod]),[['past',true],['undated',true]]);
});

test('predicted, cancelled and transfer records alone do not bring an out-of-period event into view',()=>{
 const base=fixture();base.events=['predicted','cancelled','transfer','archived'].map(id=>event(id,'2027-01-01',{active:id!=='archived'}));
 base.transactions=[tx({id:'p',eventId:'predicted',status:'Previsto'}),tx({id:'c',eventId:'cancelled',status:'Cancelado'}),tx({id:'t',eventId:'transfer',type:'Transferência',categoryId:'',destinationId:'b'}),tx({id:'a',eventId:'archived'})];
 const result=report(base,'2026-01-01','2026-12-31');assert.deepEqual(result.events,[]);
 assert.equal(result.income,50);assert.equal(result.pendingIncome,50);
});

test('events on a different day in the same month follow the exact interval, not just the year',()=>{
 const base=fixture();base.events=[event('earlier','2026-10-04'),event('inside','2026-10-17'),event('later','2026-10-30')];
 base.transactions=[tx({eventId:'later',date:'2026-10-15',amount:0.10}),tx({id:'b',eventId:'later',date:'2026-10-20',amount:0.20}),tx({id:'excluded',eventId:'earlier',date:'2026-10-09',amount:99})];
 const result=report(base,'2026-10-10','2026-10-20');
 assert.deepEqual(result.events.map(e=>[e.id,e.outsidePeriod,e.income]),[['inside',false,0],['later',true,0.30]]);
});
