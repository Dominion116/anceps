import './Skeleton.css'

/** A grey block where content will be. Decorative: the words that tell people it is loading are separate. */
export function Skeleton({ width = '100%', height = '1em', className = '' }: { width?: string; height?: string; className?: string }) {
  return <span className={`skeleton ${className}`.trim()} style={{ width, height }} aria-hidden="true" />
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <span className="skeleton-text" aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} width={index === lines - 1 && lines > 1 ? '62%' : '100%'} />
      ))}
    </span>
  )
}

/** The shape of the workbench, while the first events of a run are on their way. */
export function SkeletonWorkbench() {
  return (
    <div className="skeleton-workbench" aria-hidden="true">
      <div className="skeleton-workbench__top">
        <div>
          <Skeleton width="min(320px, 70%)" height="2rem" />
          <Skeleton width="min(220px, 50%)" height="1rem" />
        </div>
        <div className="skeleton-workbench__counts">
          <Skeleton height="3rem" />
          <Skeleton height="3rem" />
          <Skeleton height="3rem" />
        </div>
      </div>
      <div className="skeleton-workbench__steps">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} height="0.75rem" />
        ))}
      </div>
      <div className="skeleton-workbench__areas">
        {['The spec', 'Splits', 'Builders'].map((name) => (
          <div key={name} className="skeleton-workbench__area">
            <Skeleton width="40%" height="1.5rem" />
            <SkeletonText lines={5} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** The shape of a report, while it loads. */
export function SkeletonReport() {
  return (
    <div className="skeleton-report" aria-hidden="true">
      <Skeleton width="80%" height="2.5rem" />
      <SkeletonText lines={2} />
      <Skeleton height="9rem" />
      <Skeleton width="45%" height="1.75rem" />
      <SkeletonText lines={4} />
    </div>
  )
}
