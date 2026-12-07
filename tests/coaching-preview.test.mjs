import test from 'node:test'
import assert from 'node:assert/strict'
import {FIELDS,DEMO_RECORDS,dateParts,redFlag,makeRecord,matches,csv} from '../src/components/coaching/coachingRules.js'
test('original 21-column order and quarter/date validation',()=>{assert.equal(FIELDS.length,21);assert.equal(FIELDS[0][1],'Serial #');assert.equal(FIELDS[20][1],'Follow-Up & Future Focus');assert.equal(dateParts('2026-04-01').quarter,'Q2 (Apr-Jun)');assert.throws(()=>dateParts('2026-02-30'));assert.throws(()=>makeRecord({date:'2026-01-01'},[]))})
test('classification is exact, not a substring match',()=>{assert.match(redFlag('Conduct and Behavior'),/RED FLAG/);assert.match(redFlag('Not Applicable'),/Standard/);assert.match(redFlag('Conduct'),/Standard/)})
test('preview serial stays unique within the month',()=>{const form={employeeId:'DEMO-001',date:'2026-01-01',category:'Performance Coaching'};const a=makeRecord(form,[]);const b=makeRecord(form,[a]);assert.notEqual(a.serial,b.serial)})
test('filters and CSV injection neutralization',()=>{assert.equal(DEMO_RECORDS.filter(r=>matches(r,{quarter:'Q4 (Oct-Dec)'})).length,2);assert.ok(csv([{topic:'=1+1',facts:'a,"b"'}]).includes("\"'=1+1\""));assert.ok(csv([{facts:'a,"b"'}]).includes('"a,""b"""'))})
