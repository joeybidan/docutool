import {useCallback,useEffect,useRef,useState} from 'react'
import {access} from './coachingAuth.js'

export default function LiveCoaching({leader,Workspace,onRevoked}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true)
 const pending=useRef(null)
 const call=useCallback(async(action,payload={})=>{
  try{return await access(action,payload)}catch(e){if(e.status===401||e.status===403){setData(null);await onRevoked()}throw e}
 },[onRevoked])
 async function refresh(){setLoading(true);try{setData(await call('workspace'));setError('')}catch(e){setData(null);setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{let alive=true;call('workspace').then(v=>{if(alive)setData(v)}).catch(e=>{if(alive)setError(e.message)}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[])
 useEffect(()=>{const check=()=>refresh();window.addEventListener('focus',check);return()=>window.removeEventListener('focus',check)},[])
 async function save(form,edit){const payload={employeeId:form.employeeId,date:form.date,category:form.category,level:form.level,instance:form.instance,closure:form.closure,handbook:form.handbook,topic:form.topic,facts:form.facts,rca:form.rca,explanation:form.explanation,action:form.action,supervisorAction:form.supervisorAction,followup:form.followup}
 const fingerprint=JSON.stringify(payload)+String(edit?.serial||'')+String(edit?.version||'')
 if(!pending.current||pending.current.fingerprint!==fingerprint)pending.current={fingerprint,id:crypto.randomUUID()}
 const r=await call('save-record',{record:payload,serial:edit?.serial||null,version:edit?.version||null,requestId:pending.current.id});pending.current=null
 try{setData(await call('workspace'))}catch(e){if(e.status===401||e.status===403)throw e;setData(old=>old?{...old,records:[r.record,...old.records.filter(x=>x.serial!==r.record.serial)]}:old);setError('Entry saved. Refresh records to update the full dashboard.')}return r.record
 }
 async function archive(r){await call('archive-record',{serial:r.serial,version:r.version});setData(await call('workspace'))}
 async function saveEmployee(employee){await call('save-employee',{employee});setData(await call('workspace'))}
 async function assign(value,grant){await call('assign',{leaderId:value.leader,employeeId:value.employee,grant});setData(await call('workspace'))}
 if(loading&&!data)return <section className="coach-card">Loading authorized coaching records…</section>
 if(!data)return <section className="coach-card"><h2>Coaching data unavailable</h2><p role="alert">{error||'The database has not been activated.'}</p><button onClick={refresh}>Retry</button><p>Contact Joey if the problem continues.</p></section>
 return <>{error&&<p className="coach-notice" role="status">{error}</p>}<div className="coach-actions"><button onClick={refresh}>Refresh records</button></div><Workspace demo={false} leader={leader} initialRecords={data.records} employees={data.employees} referenceGuides={data.guides} leaders={data.leaders||[]} onSave={save} onArchive={archive} onEmployeeSave={saveEmployee} onAssign={assign} onExport={async()=>{const next=await call('workspace');setData(next);return next.records}}/></>
}
