// Section titles lead to their existing focused routes.
// Leave the title as plain text when already on that route to avoid reloading an active form.
export function SectionHeadingLink({ slug, children }) {
  if (!slug) return <>{children}</>
  const currentRoute = typeof window === 'undefined' ? ''
    : window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase()
  if (currentRoute === slug) return <>{children}</>
  return <a className="section-heading-link" href={`/${slug}`} title="Open focused view">{children}</a>
}
