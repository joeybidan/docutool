import { isCoachingTestPreview } from '../admin/adminPreviewMode.js'

export const FICTIONAL_TEST_EMAIL = 'docutool.coaching.test@example.com'
export const FICTIONAL_STAFF_EMAIL = 'docutool.coaching.staff@example.com'
const fictionalTestEmails = new Set([FICTIONAL_TEST_EMAIL, FICTIONAL_STAFF_EMAIL])

// This exception cannot apply to production, another preview, or another database.
// The calling server must still authenticate and authorize the roster owner.
export function allowsFictionalTestEmail({ context, enabled, allowTestBackend, hostname, url } = {}) {
 return context !== 'production'
   && enabled === 'true'
   && allowTestBackend === 'true'
   && isCoachingTestPreview(hostname, url)
}

export function isAllowedCoachingEmail(email, environment) {
 if (typeof email !== 'string' || email.length > 254) return false
 return /^[^\s@]+@cognizant\.com$/.test(email)
   || (fictionalTestEmails.has(email) && allowsFictionalTestEmail(environment))
}

// Fail closed on unknown deploy contexts or mismatched database projects.
export function isCoachingBackendEnabled({context, enabled, allowTestBackend, url} = {}) {
 if (enabled !== 'true' || typeof url !== 'string') return false
 const project = url.trim().replace(/\/$/, '')
 if (context === 'production') return project === 'https://blefujvmurpkgmiazbiq.supabase.co' && allowTestBackend !== 'true'
 return context === 'deploy-preview' && allowTestBackend === 'true' && project === 'https://uufqguddckzkdrxgjzmq.supabase.co'
}
