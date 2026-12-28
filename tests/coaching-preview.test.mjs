import test from 'node:test'
import assert from 'node:assert/strict'
import {FIELDS,DEMO_RECORDS,dateParts,redFlag,makeRecord,matches,csv} from '../src/components/coaching/coachingRules.js'
test('original 21-column order and quarter/date validation',()=>{assert.equal(FIELDS.length,21);assert.equal(FIELDS[0][1],'Serial #');assert.equal(FIELDS[20][1],'Follow-Up & Future Focus');assert.equal(dateParts('2026-04-01').quarter,'Q2 (Apr-Jun)');assert.throws(()=>dateParts('2026-02-30'));assert.throws(()=>makeRecord({date:'2026-01-01'},[]))})
test('classification is exact, not a substring match',()=>{assert.match(redFlag('Conduct and Behavior'),/RED FLAG/);assert.match(redFlag('Not Applicable'),/Standard/);assert.match(redFlag('Conduct'),/Standard/)})
test('preview serial stays unique within the month',()=>{const form={employeeId:'DEMO-001',date:'2026-01-01',category:'Performance Coaching'};const a=makeRecord(form,[]);const b=makeRecord(form,[a]);assert.notEqual(a.serial,b.serial)})
test('filters and CSV injection neutralization',()=>{assert.equal(DEMO_RECORDS.filter(r=>matches(r,{quarter:'Q4 (Oct-Dec)'})).length,2);assert.ok(csv([{topic:'=1+1',facts:'a,"b"'}]).includes("\"'=1+1\""));assert.ok(csv([{facts:'a,"b"'}]).includes('"a,""b"""'))})

import {employeeMatrix,matrixRows,groupCounts,monthsOf,isFlag,ALL_CATEGORIES,RCA_OPTIONS,INSTANCES} from '../src/components/coaching/coachingRules.js'
test('dashboard counts, zero months and risk indicators match the selected records',()=>{const rows=DEMO_RECORDS;assert.equal(monthsOf(rows,'2026').length,12);assert.equal(groupCounts(rows,'category').reduce((n,r)=>n+r.total,0),3);assert.equal(matrixRows(rows).reduce((n,r)=>n+r.quarters.reduce((s,x)=>s+x,0),0),3);assert.equal(employeeMatrix([{employeeId:rows[0].employeeId}],rows,[],2026)[0].risk,'Green');assert.ok(ALL_CATEGORIES.includes('Documentation & Reporting'));assert.ok(RCA_OPTIONS.includes('Behavioral'));assert.ok(INSTANCES.includes('4th Instance'));assert.equal(rows.filter(isFlag).length,1)})

import {EMPLOYEES,HANDBOOK_OPTIONS} from '../src/components/coaching/coachingRules.js'
test('preview matches roster scale without real identities and preserves workbook dropdowns',()=>{assert.equal(EMPLOYEES.length,48);assert.equal(new Set(EMPLOYEES.map(e=>e.employeeId)).size,48);assert.ok(EMPLOYEES.every(e=>e.employeeId.startsWith('DEMO-')));assert.ok(HANDBOOK_OPTIONS.includes('Conduct and Behavior'));assert.equal(employeeMatrix(EMPLOYEES,DEMO_RECORDS,DEMO_RECORDS,'2026').length,48)})

import { isCoachingTestPreview } from '../src/components/admin/adminPreviewMode.js'
test('isolated roster mode is restricted to preview 30 and the test project',()=>{
 const host='deploy-preview-30--ctsdocutool.netlify.app',url='https://uufqguddckzkdrxgjzmq.supabase.co'
 assert.equal(isCoachingTestPreview(host,url),true)
 assert.equal(isCoachingTestPreview(host,url+'/'),true)
 assert.equal(isCoachingTestPreview('ctsdocutool.netlify.app',url),false)
 assert.equal(isCoachingTestPreview(host,'https://blefujvmurpkgmiazbiq.supabase.co'),false)
 assert.equal(isCoachingTestPreview('deploy-preview-31--ctsdocutool.netlify.app',url),false)
 assert.equal(isCoachingTestPreview(host,undefined),false)
})

import { FICTIONAL_TEST_EMAIL, FICTIONAL_STAFF_EMAIL, isAllowedCoachingEmail, allowsFictionalTestEmail } from '../src/components/coaching/coachingEmailPolicy.js'
test('fictional test address is allowed only for the explicitly enabled isolated preview',()=>{
 const env={context:'deploy-preview',enabled:'true',allowTestBackend:'true',hostname:'deploy-preview-30--ctsdocutool.netlify.app',url:'https://uufqguddckzkdrxgjzmq.supabase.co'}
 assert.equal(allowsFictionalTestEmail(env),true)
 assert.equal(isAllowedCoachingEmail(FICTIONAL_TEST_EMAIL,env),true)
 assert.equal(isAllowedCoachingEmail(FICTIONAL_STAFF_EMAIL,env),true)
 assert.equal(isAllowedCoachingEmail('other@example.com',env),false)
 assert.equal(isAllowedCoachingEmail('name@cognizant.com',env),true)
 for(const override of [{context:'production'},{enabled:'false'},{allowTestBackend:'false'},{hostname:'ctsdocutool.netlify.app'},{hostname:'deploy-preview-31--ctsdocutool.netlify.app'},{url:'https://blefujvmurpkgmiazbiq.supabase.co'},{url:undefined}]){
  assert.equal(isAllowedCoachingEmail(FICTIONAL_TEST_EMAIL,{...env,...override}),false)
  assert.equal(isAllowedCoachingEmail(FICTIONAL_STAFF_EMAIL,{...env,...override}),false)
  assert.equal(isAllowedCoachingEmail('name@cognizant.com',{...env,...override}),true)
 }
 assert.equal(isAllowedCoachingEmail(FICTIONAL_TEST_EMAIL),false)
 assert.equal(isAllowedCoachingEmail(FICTIONAL_STAFF_EMAIL),false)
 assert.equal(isAllowedCoachingEmail('name@cognizant.com.example.com',env),false)
 assert.equal(isAllowedCoachingEmail('name@gmail.com',env),false)
})

import { isCoachingBackendEnabled } from '../src/components/coaching/coachingEmailPolicy.js'
test('runtime activation fails closed and separates production from preview databases',()=>{
 const production={context:'production',enabled:'true',allowTestBackend:'false',url:'https://blefujvmurpkgmiazbiq.supabase.co'}
 const preview={context:'deploy-preview',enabled:'true',allowTestBackend:'true',url:'https://uufqguddckzkdrxgjzmq.supabase.co'}
 assert.equal(isCoachingBackendEnabled(production),true)
 assert.equal(isCoachingBackendEnabled(preview),true)
 for(const override of [{context:undefined},{context:'branch-deploy'},{enabled:'false'},{allowTestBackend:'true'},{url:preview.url},{url:undefined}]) assert.equal(isCoachingBackendEnabled({...production,...override}),false)
 for(const override of [{context:undefined},{context:'production'},{enabled:'false'},{allowTestBackend:'false'},{url:production.url},{url:undefined}]) assert.equal(isCoachingBackendEnabled({...preview,...override}),false)
})
