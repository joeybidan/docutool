import { useEffect, useState } from 'react'
import { access } from '../coaching/coachingAuth.js'
import { FICTIONAL_TEST_EMAIL } from '../coaching/coachingEmailPolicy.js'
import '../coaching/coaching.css'
const empty={name:'',email:'',role:'supervisor'}
export default function LeadersRosterManager({coachingTestOnly=false}){
 const [rows,setRows]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[password,setPassword]=useState(''),[ready,setReady]=useState(false)
 async function load(){const r=await access('list',{},true);setRows(r.leaders);setReady(true)}
 useEffect(()=>{load().catch(e=>setError(e.message))},[])
 async function run(action,payload){setBusy(true);setError('');setPassword('');try{const r=await access(action,payload,true);if(r.temporaryPassword)setPassword(r.temporaryPassword);await load();setEditing(null);setForm(empty)}catch(e){setError(e.message);try{await load()}catch{}}finally{setBusy(false)}}
 return <section className="coach-scope coach-roster">
  <div className="coach-heading"><div><h2>Leaders Roster</h2><p>Owner-only access · no invitation emails</p></div><a href="/coaching-preview" target="_blank" rel="noreferrer">GUI preview ↗</a></div>
  {coachingTestOnly&&<p className="coach-notice">Test only: use {FICTIONAL_TEST_EMAIL} for the fictional manager. Do not add real leaders here.</p>}
  {error&&<div className="coach-error" role="alert">{error}</div>}
  {password&&<div className="coach-notice" role="status"><strong>Temporary password (shown once)</strong><p><code>{password}</code></p><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(password)}catch{setError('Copy failed; select the password manually.')}}}>Copy password</button> <button type="button" onClick={()=>setPassword('')}>Dismiss</button><p>Share privately using an approved channel. The leader must change it before entering Coaching.</p></div>}
  {ready&&<><div className="coach-metrics"><div><small>Registered</small><strong>{rows.length}</strong></div><div><small>Active</small><strong>{rows.filter(r=>r.active&&!r.must_change_password).length}</strong></div><div><small>Setup pending</small><strong>{rows.filter(r=>r.active&&r.must_change_password).length}</strong></div></div>
  <form className="coach-card coach-form" onSubmit={e=>{e.preventDefault();run(editing?'edit':'create',{...form,id:editing})}}>
   <h3>{editing?'Edit leader':'Add leader'}</h3><div className="coach-fields"><label>Full name<input required maxLength={160} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>{coachingTestOnly?'Email (test or Cognizant)':'Cognizant email'}<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder={coachingTestOnly?FICTIONAL_TEST_EMAIL:"name@cognizant.com"}/></label><label>Role<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option value="manager">Manager</option><option value="supervisor">Supervisor</option><option value="qa">QA</option></select></label></div><div className="coach-actions"><button className="coach-primary" disabled={busy}>{editing?'Save changes':'Create leader account'}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setForm(empty)}}>Cancel</button>}</div>
  </form>
  <div className="coach-table-wrap"><table><thead><tr><th>Leader</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(r=><tr key={r.user_id}><td><strong>{r.full_name}</strong><br/><small>{r.email}</small></td><td>{r.role}</td><td>{!r.active?'Revoked':r.must_change_password?'First login pending':'Active'}</td><td><div className="coach-actions"><button disabled={busy} onClick={()=>{setEditing(r.user_id);setForm({name:r.full_name,email:r.email,role:r.role})}}>Edit</button><button disabled={busy} onClick={()=>{if(window.confirm('Reset this leader’s password?'))run('reset',{id:r.user_id})}}>Reset password</button><button disabled={busy} onClick={()=>{if(window.confirm(r.active?'Revoke access? Historical identity is retained.':'Reactivate this leader?'))run(r.active?'remove':'reactivate',{id:r.user_id})}}>{r.active?'Remove':'Reactivate'}</button></div></td></tr>)}</tbody></table>{!rows.length&&<p>No leaders registered.</p>}</div></>}
 </section>
}
