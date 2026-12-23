import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { allowsFictionalTestEmail, isAllowedCoachingEmail } from '../../src/components/coaching/coachingEmailPolicy.js'

const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const roles=new Set(['manager','supervisor','qa'])
const tempPassword=()=>randomBytes(18).toString('base64url')+'!Aa7'
const columns='user_id,full_name,email,role,active,must_change_password,created_at,updated_at,access_after'
const stop=(message,status=400)=>Object.assign(new Error(message),{status})
const update=async(db,id,values)=>{
 const {data,error}=await db.from('coaching_leaders').update({...values,updated_at:new Date().toISOString()}).eq('user_id',id).select(columns).single()
 if(error)throw stop('Roster update failed. Contact the administrator.',503)
 return data
}
function details(body, environment) {
 const name=String(body.name||'').trim(), email=String(body.email||'').trim().toLowerCase(), role=body.role
 if(!name||name.length>160||!isAllowedCoachingEmail(email,environment)||!roles.has(role))throw stop(allowsFictionalTestEmail(environment)?'Enter a name, leadership role, and Cognizant email or the designated fictional test email.':'Enter a name, valid @cognizant.com email and leadership role.')
 return {full_name:name,email,role}
}
export default async function handler(request) {
 if(request.method!=='POST')return reply(405,{error:'Method not allowed.'})
 // Production is opt-in. Deploy previews MUST use a separate test project and explicit opt-in.
 const preview=process.env.CONTEXT!=='production'
 if(process.env.COACHING_ENABLED!=='true'||(preview&&process.env.COACHING_ALLOW_TEST_BACKEND!=='true'))return reply(503,{error:'Coaching backend is not enabled. Use the fictional GUI preview.'})
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL
 const emailEnvironment={context:process.env.CONTEXT,enabled:process.env.COACHING_ENABLED,allowTestBackend:process.env.COACHING_ALLOW_TEST_BACKEND,hostname:new URL(request.url).hostname,url}
 const secret=process.env.COACHING_SUPABASE_SECRET_KEY
 const publishable=process.env.VITE_SUPABASE_PUBLISHABLE_KEY||process.env.VITE_SUPABASE_ANON_KEY
 const ownerId=process.env.COACHING_OWNER_USER_ID
 if(!url||!secret||!publishable||!ownerId)return reply(503,{error:'Coaching backend is not configured.'})
 const token=request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
 if(!token)return reply(401,{error:'Sign in required.'})
 const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}
 const db=createClient(url,secret,opts)
 try {
  const {data:auth,error:authError}=await db.auth.getUser(token)
  const user=auth?.user
  if(authError||!user)return reply(401,{error:'Sign in required.'})
  const body=await request.json()
  const action=body.action
  let sessionId
  try{sessionId=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8')).session_id}catch{}
  const sessionArgs={p_actor:user.id,p_email:user.email||'',p_session:sessionId||null}
  const isOwner=user.id===ownerId&&user.app_metadata?.docutool_role==='admin'
  const {data:leader,error:leaderError}=await db.from('coaching_leaders').select(columns).eq('user_id',user.id).maybeSingle()
  if(leaderError)throw stop('Coaching roster is not available.',503)
  const workspaceActions=new Set(['workspace','save-record','archive-record','save-employee','assign'])
  if(action==='status'||action==='change-password'||workspaceActions.has(action)){
   if(!sessionId)throw stop('Sign in again to continue.',401)
   const {data:valid,error:sessionError}=await db.rpc('coaching_session_valid',sessionArgs)
   if(sessionError)throw stop('Coaching database setup is incomplete.',503)
   if(!valid)throw stop('Coaching access is not available. Sign in again or contact your administrator.',403)
  }
  if(workspaceActions.has(action)){
   const calls={
    workspace:['coaching_workspace',{}],
    'save-record':['coaching_save_record',{p_record:body.record,p_serial:body.serial||null,p_version:body.version||null,p_request:body.requestId}],
    'archive-record':['coaching_archive_record',{p_serial:body.serial,p_version:body.version}],
    'save-employee':['coaching_save_employee',{p_employee:body.employee}],
    assign:['coaching_assign',{p_leader:body.leaderId,p_employee:body.employeeId,p_grant:body.grant===true}]
   }
   const [name,args]=calls[action]
   const {data,error}=await db.rpc(name,{...sessionArgs,...args})
   if(error){
    if(error.code==='42501')throw stop('Coaching access denied. Contact your administrator.',403)
    if(error.message?.includes('VERSION_CONFLICT'))throw stop('This record changed. Refresh before editing.',409)
    if(error.message?.includes('IMMUTABLE_IDENTITY'))throw stop('The original employee and coaching date cannot be changed.',400)
    if(/INVALID_|DUPLICATE_REQUEST|RECORD_UNAVAILABLE/.test(error.message||''))throw stop('Check the employee, date and dropdown values, or refresh the record.',400)
    throw stop('Coaching request failed. Contact your administrator.',503)
   }
   return reply(200,action==='save-record'?{record:data}:data)
  }
  if(action==='status'||action==='change-password'){
   if(!leader?.active||leader.email!==user.email?.toLowerCase())throw stop('Coaching access is not available. Contact your administrator.',403)
   if(action==='status')return reply(200,{leader})
   if(!leader.must_change_password)throw stop('Password setup is not pending.')
   const old=String(body.currentPassword||''),next=String(body.newPassword||'')
   if(next.length<12||next.length>128||old===next)throw stop('Choose a different password with 12–128 characters.')
   const verifier=createClient(url,publishable,opts)
   const {data:verified,error:verifyError}=await verifier.auth.signInWithPassword({email:leader.email,password:old})
   if(verifyError||verified.user?.id!==user.id)throw stop('Incorrect email or password.',401)
   const {error}=await db.auth.admin.updateUserById(user.id,{password:next})
   if(error)throw stop('Password change failed. Contact your administrator.',503)
   // If this fails the account stays blocked; owner can reset it again.
   const changed=await update(db,user.id,{must_change_password:false,access_after:new Date().toISOString()})
   return reply(200,{leader:changed})
  }
  if(!isOwner)throw stop('Only the DocuTool owner can manage leaders.',403)
  if(action==='list'){
   const {data,error}=await db.from('coaching_leaders').select(columns).order('full_name')
   if(error)throw stop('Unable to load roster.',503)
   return reply(200,{leaders:data})
  }
  if(action==='create'){
   const values=details(body,emailEnvironment),password=tempPassword()
   const {data,error}=await db.auth.admin.createUser({email:values.email,password,email_confirm:true})
   if(error||!data?.user)throw stop('Account could not be created. Check for an existing account.',409)
   const {data:created,error:insertError}=await db.from('coaching_leaders').insert({user_id:data.user.id,...values}).select(columns).single()
   if(insertError){
    await db.auth.admin.deleteUser(data.user.id)
    throw stop('Roster creation failed; check the account in Supabase before retrying.',503)
   }
   return reply(201,{leader:created,temporaryPassword:password})
  }
  const id=String(body.id||'')
  if(!id||id===ownerId)throw stop('Invalid leader.')
  const {data:target,error:targetError}=await db.from('coaching_leaders').select(columns).eq('user_id',id).maybeSingle()
  if(targetError||!target)throw stop('Leader not found.',404)
  if(action==='edit'){
   const values=details(body,emailEnvironment)
   if(values.email!==target.email){
    // Disable access before changing the login identity. Re-enable only on successful update.
    await update(db,id,{active:false,access_after:new Date().toISOString()})
    const password=tempPassword()
    const {error}=await db.auth.admin.updateUserById(id,{email:values.email,email_confirm:true,password})
    if(error)throw stop('Email update failed; leader remains suspended until reviewed.',409)
    return reply(200,{temporaryPassword:password,leader:await update(db,id,{...values,active:target.active,must_change_password:true,access_after:new Date().toISOString()})})
   }
   return reply(200,{leader:await update(db,id,values)})
  }
  if(action==='suspend'||action==='remove'||action==='reactivate'){
   return reply(200,{leader:await update(db,id,{active:action==='reactivate',access_after:new Date().toISOString()})})
  }
  if(action==='reset'){
   await update(db,id,{must_change_password:true,access_after:new Date().toISOString()})
   const password=tempPassword()
   const {error}=await db.auth.admin.updateUserById(id,{password})
   if(error)throw stop('Reset failed; leader remains blocked until reviewed.',503)
   return reply(200,{temporaryPassword:password,leader:await update(db,id,{must_change_password:true,access_after:new Date().toISOString()})})
  }
  throw stop('Unknown action.')
 }catch(error){
  return reply(error.status||500,{error:error.status?error.message:'Coaching service failed. Contact your administrator.'})
 }
}
