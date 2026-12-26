// Only this exact deployment preview and isolated project may skip shared content.
// Never bypass authentication or owner authorization. Production stays unchanged.
export function isCoachingTestPreview(hostname, supabaseUrl) {
  return hostname === 'deploy-preview-30--ctsdocutool.netlify.app'
    && typeof supabaseUrl === 'string'
    && supabaseUrl.trim().replace(/\/$/, '') === 'https://uufqguddckzkdrxgjzmq.supabase.co'
}
