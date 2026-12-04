export function SkeletonCard() {
  return (
    <div className="card p-5 space-y-3 animate-pulse">
      <div className="flex items-start justify-between">
        <div className="w-10 h-10 skeleton rounded-lg" />
        <div className="w-16 h-5 skeleton rounded-full" />
      </div>
      <div className="space-y-2 pt-1">
        <div className="h-4 skeleton rounded w-3/4" />
        <div className="h-3 skeleton rounded w-1/2" />
      </div>
      <div className="flex gap-2 pt-1">
        <div className="h-3 skeleton rounded w-20" />
        <div className="h-3 skeleton rounded w-16" />
      </div>
      <div className="flex gap-2 pt-2">
        <div className="h-7 skeleton rounded-lg flex-1" />
        <div className="h-7 skeleton rounded-lg w-7" />
      </div>
    </div>
  );
}

export function SkeletonText({ lines = 3 }) {
  const widths = ['w-full', 'w-5/6', 'w-4/6', 'w-3/4', 'w-full', 'w-2/3'];
  return (
    <div className="space-y-2.5 animate-pulse">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className={`h-3 skeleton rounded ${widths[i % widths.length]}`} />
      ))}
    </div>
  );
}

export function SkeletonInsights() {
  return (
    <div className="space-y-4 animate-pulse">
      {['Contributions', 'Limitations', 'Future Work'].map(section => (
        <div key={section}>
          <div className="h-3.5 skeleton rounded w-28 mb-3" />
          <div className="space-y-2">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex items-start gap-2">
                <div className="w-1.5 h-1.5 rounded-full skeleton mt-1.5 flex-shrink-0" />
                <div className="h-3 skeleton rounded flex-1" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonMessage({ isUser = false }) {
  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''} animate-pulse`}>
      <div className="w-7 h-7 rounded-full skeleton flex-shrink-0 mt-0.5" />
      <div className={`space-y-1.5 max-w-[75%]`}>
        <div className={`h-16 skeleton rounded-2xl w-64`} />
      </div>
    </div>
  );
}
