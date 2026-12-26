import { createClient } from '@supabase/supabase-js'
import { getSupabaseClient } from '../../services/supabaseClient.js'

let coachingClient
export function getCoachingClient() {
 if (!coachingClient) {
  const url=import.meta.env.VITE_SUPABASE_URL?.trim()
  const key=(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim()
  if (!url||!key) throw new Error('Coaching authentication is not configured.')
  coachingClient=createClient(url,key,{auth:{storageKey:'docutool-coaching-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}})
 }
 return coachingClient
}
export async function access(action,payload={},owner=false) {
 const client=owner?getSupabaseClient():getCoachingClient()
 const {data,error}=await client.auth.getSession()
 if(error||!data.session) throw new Error('Please sign in again.')
 const response=await fetch('/.netlify/functions/coaching-access',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action,...payload}),cache:'no-store'})
 const result=await response.json().catch(()=>({error:'Coaching service is unavailable.'}))
 if(!response.ok) throw Object.assign(new Error(result.error||'Coaching service is unavailable.'),{status:response.status})
 return result
}
