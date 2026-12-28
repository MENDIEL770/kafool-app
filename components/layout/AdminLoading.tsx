/** Shown the moment a tab is tapped, until the screen's data arrives. */
export default function AdminLoading({ className = '' }: { className?: string }) {
  return (
    <div role="status" aria-label="טוען" className={`mx-auto max-w-6xl animate-pulse space-y-4 ${className}`}>
      <div className="h-8 w-40 rounded-xl bg-[#E1E4EE]" />
      <div className="h-36 rounded-[18px] bg-[#E1E4EE]" />
      <div className="kf-card space-y-4 p-5">
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="flex justify-between gap-6">
            <div className="h-4 w-1/2 rounded bg-[#ECEEF4]" /><div className="h-4 w-16 rounded bg-[#ECEEF4]" />
          </div>
        ))}
      </div>
    </div>
  )
}
