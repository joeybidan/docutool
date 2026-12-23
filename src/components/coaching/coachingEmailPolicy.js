import { isCoachingTestPreview } from '../admin/adminPreviewMode.js'

export const FICTIONAL_TEST_EMAIL = 'docutool.coaching.test@example.com'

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
   || (email === FICTIONAL_TEST_EMAIL && allowsFictionalTestEmail(environment))
}
