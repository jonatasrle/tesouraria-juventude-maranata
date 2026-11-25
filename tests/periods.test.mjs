import test from 'node:test';
import assert from 'node:assert/strict';
import {periodPresets,eventPeriodAfterSave} from '../src/periods.mjs';
import {normalize,report} from '../src/domain.mjs';
import {fixture} from './fixtures.mjs';

test('event presets include future dates while financial presets still end today',()=>{
 const today='2026-11-25',financial=periodPresets(today),events=periodPresets(today,{fullPeriods:true});
 assert.deepEqual(financial[0][1],{from:'2026-01-01',to:today});
 assert.deepEqual(financial[1][1],{from:'2026-11-01',to:today});
 assert.deepEqual(events[0][1],{from:'2026-01-01',to:'2026-12-31'});
 assert.deepEqual(events[1][1],{from:'2026-11-01',to:'2026-11-30'});
 assert.deepEqual(events[2][1],financial[2][1]);
 assert.equal(periodPresets('2028-02-10',{fullPeriods:true})[1][1].to,'2028-02-29');
});

test('a newly created future event is visible with zero movements and stays out of the previous year',()=>{
 const base=fixture();base.events=[normalize('events',{id:'new-event',name:'Confraternização',date:'2026-12-12',active:true})];
 const before=structuredClone(base),period=periodPresets('2026-11-25',{fullPeriods:true})[0][1];
 const result=report(base,period.from,period.to);
 assert.deepEqual(result.events.map(e=>[e.id,e.income,e.expense]),[['new-event',0,0]]);
 assert.equal(report(base,'2025-01-01','2025-12-31').events.length,0);
 assert.deepEqual(base,before);
});

test('saving a next-year event reveals its year; saving inside a custom range preserves that range',()=>{
 const period={from:'2026-11-01',to:'2026-11-30'};
 assert.deepEqual(eventPeriodAfterSave({date:'2027-01-16'},period,'2026-11-25'),{from:'2027-01-01',to:'2027-12-31'});
 assert.equal(eventPeriodAfterSave({date:'2026-11-27'},period,'2026-11-25'),period);
 assert.deepEqual(eventPeriodAfterSave({date:'2025-02-01'},period,'2026-11-25'),{from:'2025-01-01',to:'2025-12-31'});
});

test('undated new events use the registration date and editing an existing undated event preserves its year',()=>{
 const base=fixture();base.events=[normalize('events',{id:'undated',name:'Sem data',active:true})];
 Object.assign(base.events[0],{createdAt:'2026-11-25T23:00:00Z',updatedAt:'2026-11-25T23:00:00Z'});
 assert.equal(report(base,'2026-01-01','2026-12-31').events.length,1);
 assert.equal(report(base,'2025-01-01','2025-12-31').events.length,0);
 const prior={from:'2025-01-01',to:'2025-12-31'};
 assert.deepEqual(eventPeriodAfterSave({},prior,'2026-11-25'),{from:'2026-01-01',to:'2026-12-31'});
 assert.equal(eventPeriodAfterSave({createdAt:'2025-06-01T12:00:00Z'},prior,'2026-11-25'),prior);
});
test('an undated event registered near UTC midnight stays in its Brazilian year',()=>{
 const base=fixture();base.events=[{...normalize('events',{id:'midnight',name:'Cadastro',active:true}),createdAt:'2027-01-01T01:00:00Z'}];
 assert.equal(report(base,'2026-01-01','2026-12-31').events.length,1);
 assert.equal(report(base,'2027-01-01','2027-12-31').events.length,0);
 const period={from:'2026-01-01',to:'2026-12-31'};
 assert.equal(eventPeriodAfterSave(base.events[0],period,'2026-12-31'),period);
});
