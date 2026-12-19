// Generic workbook field labels and fictional fixtures only. Never commit real coaching data.
export const FIELDS = [
 ['serial','Serial #'],['employeeId','Employee ID'],['name','Name'],['project','Project Designation'],['supervisor','Supervisor'],['date','Coaching Date'],['quarter','Quarter'],['year','Year'],['category','Coaching Category'],['redFlag','Red Flag?'],['level','Level of Offense'],['instance','Infraction Instance'],['closure','Coaching Closure Status'],['handbook','Handbook Provision'],['topic','Coaching Topic'],['facts','Statement of Facts'],['rca','RCA'],['explanation','Agent Explanation'],['action','Action Plan'],['supervisorAction','Supervisor Action Plan'],['followup','Follow-Up & Future Focus'],
]
export const CATEGORIES = ['Not Applicable','Performance Coaching','Undertime/Tardiness/Overbreak','NCNS/Unauthorized Absence/CWD Absence','Conduct and Behavior','Neglect of Duty','Job Abandonment','Attendance','Use of Company Property','Confidentiality of Work Environment','Inappropriate / Prohibited Attire','Business and Confidentiality','Others: AUP - GLOBAL POLICY']
export const RED_FLAGS = new Set([CATEGORIES[3],CATEGORIES[4],CATEGORIES[6],CATEGORIES[9],CATEGORIES[11],CATEGORIES[12]])
// The worksheet has a second list of developmental topics; historical rows use it too.
export const DEVELOPMENT_CATEGORIES = ['Positive Behavior / Recognition','Performance Excellence','Career Development / Readiness','Engagement & Team Contribution','GoPerform','Attendance & Adherence','Productivity & Performance','Quality & Accuracy','Documentation & Reporting','Compliance & Policy Violation','Customer Experience / Communication','Process & Procedural Adherence','Knowledge & Skill Gap','Behavioral / Conduct','Escalation Management']
export const ALL_CATEGORIES = [...new Set([...CATEGORIES,...DEVELOPMENT_CATEGORIES])]
export const RCA_OPTIONS = ['Not Applicable','Knowledge Gap','Skill Gap','Behavioral']
export const INSTANCES = ['Not Applicable','1st Instance','2nd Instance','3rd Instance','4th Instance']
export const LEVELS = ['Not Applicable','Level 1 (6 Months Rolloff Period)','Level 2 (9 Months Rolloff Period)','Level 3 (12 Months Rolloff Period)']
export const CLOSURES = ['Not Applicable','Documented Coaching','Final Verbal Warning','First Written Warning','Final Written Warning']
export const HANDBOOK = ['Not Applicable','11.0 Undertime/Tardiness/Overbreak','11.0 Attendance – NCNS/Unauthorized Absence','11.0 Conduct and Behavior','11.0 Neglect of Duty','11.0 Job Abandonment','11.0 Use of Company Property','11.0 Confidentiality of Work Environment','11.0 Inappropriate/Prohibited Attire','11.0 Business Confidentiality','AUP - Global Policy']
export const HANDBOOK_OPTIONS = [...new Set([...HANDBOOK,...CATEGORIES])]
export const QUARTERS = ['Q1 (Jan-Mar)','Q2 (Apr-Jun)','Q3 (Jul-Sep)','Q4 (Oct-Dec)']
export const redFlag = category => RED_FLAGS.has(category) ? '🚩 RED FLAG' : '✔ Standard'
export function dateParts(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('Enter a valid coaching date.')
  const parsed = new Date(date+'T00:00:00Z')
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10) !== date) throw new Error('Enter a valid coaching date.')
  return {quarter:QUARTERS[Math.floor(parsed.getUTCMonth()/3)],year:parsed.getUTCFullYear()}
}
export const EMPLOYEES = [
 {employeeId:'DEMO-001',name:'Employee A',project:'Demo Operations',supervisor:'Supervisor 1',designation:'Demo Associate'},
 {employeeId:'DEMO-002',name:'Employee B',project:'Demo Operations',supervisor:'Supervisor 2',designation:'Demo Associate'},
 {employeeId:'DEMO-003',name:'Employee C',project:'Demo Quality',supervisor:'Supervisor 1',designation:'Demo Associate'},
 ...Array.from({length:45},(_,i)=>({employeeId:'DEMO-'+String(i+4).padStart(3,'0'),name:'Demo Employee '+String(i+4).padStart(2,'0'),project:i%3===0?'Demo Quality':'Demo Operations',supervisor:'Supervisor '+(i%2+1),designation:'Demo Associate'}))
]
export function makeRecord(form,records) {
  if (!form.employeeId) throw new Error('Please enter Employee ID before saving.')
  const employee=EMPLOYEES.find(e=>e.employeeId===form.employeeId)
  if (!employee) throw new Error('Select a fictional preview employee.')
  const {quarter,year}=dateParts(form.date)
  const month=form.date.slice(0,7)
  // Preview-only counter; real serial allocation must be transactional in Phase 2.
  const prefix=month+'-'+employee.employeeId.replace(/\s/g,'').slice(0,4)
  const max=records.filter(r=>r.serial?.startsWith(prefix+'-')).reduce((m,r)=>Math.max(m,Number(r.serial?.split('-').at(-1))||0),0)
  const serial=prefix+'-'+String(max+1).padStart(3,'0')
  return {...form,...employee,serial,quarter,year,redFlag:redFlag(form.category)}
}
export const DEMO_RECORDS = [
 {employeeId:'DEMO-001',date:'2026-07-22',category:'Performance Coaching',topic:'Practice accurate documentation',coach:'Supervisor 1',closure:'Documented Coaching'},
 {employeeId:'DEMO-002',date:'2026-10-03',category:'Conduct and Behavior',topic:'Discuss professional communication',coach:'Supervisor 2',closure:'Documented Coaching'},
 {employeeId:'DEMO-003',date:'2026-11-14',category:'Performance Coaching',topic:'Review quality checklist',coach:'QA 1',closure:'Documented Coaching'}
].reduce((rows,f)=>[...rows,makeRecord({...f,level:'Not Applicable',instance:'Not Applicable',handbook:'Not Applicable',facts:'Fictional example for the interface only.',rca:'Skill Gap',explanation:'Fictional example.',action:'Practice the agreed steps.',supervisorAction:'Review progress.',followup:'Review at the next coaching session.'},rows)],[])
export function matches(r,f) {
 return (!f.year||String(r.year)===f.year)&&(!f.quarter||r.quarter===f.quarter)&&(!f.employee||r.employeeId===f.employee)&&(!f.coach||(r.coach||'Not stated')===f.coach)&&(!f.category||r.category===f.category)&&(!f.month||r.date.slice(0,7)===f.month)&&(!f.supervisor||(r.supervisor||'Not stated')===f.supervisor)&&(!f.closure||(r.closure||'Not stated')===f.closure)&&(!f.project||r.project===f.project)&&(!f.red||isFlag(r)===(f.red==='flag'))&&(!f.search||FIELDS.some(([k])=>String(r[k]??'').toLowerCase().includes(f.search.toLowerCase())))
}
export function csv(rows) {
 const cell=v=>{let s=String(v??'');if(/^[\s]*[=+\-@]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
 return '\uFEFF'+[FIELDS.map(([,label])=>cell(label)).join(','),...rows.map(r=>FIELDS.map(([key])=>cell(r[key])).join(','))].join('\r\n')
}

export const isFlag = r => String(r.redFlag||'').toUpperCase().includes('RED FLAG')
export function riskLabel(records){return records.some(isFlag)?'Red':records.length>=2?'Amber':'Green'}
export function groupCounts(rows,key){const map=new Map();for(const r of rows){const k=r[key]||'Not stated';const v=map.get(k)||{label:k,total:0,flags:0,people:new Set()};v.total++;if(isFlag(r))v.flags++;v.people.add(r.employeeId);map.set(k,v)}return [...map.values()].map(v=>({...v,people:v.people.size})).sort((a,b)=>b.total-a.total||a.label.localeCompare(b.label))}
export function monthsOf(rows,year){const years=year?[String(year)]:[...new Set(rows.map(r=>String(r.year)))].sort();return years.flatMap(y=>Array.from({length:12},(_,i)=>y+'-'+String(i+1).padStart(2,'0')))}
export function employeeMatrix(people,records,filtered,year){return people.map(e=>{const own=records.filter(r=>r.employeeId===e.employeeId);const period=filtered.filter(r=>r.employeeId===e.employeeId);const last=own.map(r=>r.date).sort().at(-1)||'—';return {...e,total:own.length,period:period.length,yearTotal:own.filter(r=>!year||String(r.year)===String(year)).length,flags:period.filter(isFlag).length,last,risk:riskLabel(period)}})}
export function matrixRows(rows){return groupCounts(rows,'category').map(c=>({...c,quarters:QUARTERS.map(q=>rows.filter(r=>(r.category||'Not stated')===c.label&&r.quarter===q).length)}))}
