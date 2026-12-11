/** Skeleton in the real layout's shape, so nothing jumps when times arrive. */
export default function Loading() {
  return (
    <main
      id="main"
      aria-busy="true"
      className="mx-auto w-full max-w-6xl px-5 pt-10 pb-24 sm:px-8 lg:pt-16"
    >
      <p role="status" className="sr-only">
        Loading services and open times…
      </p>
      <div aria-hidden="true" className="max-w-[38rem] animate-pulse motion-reduce:animate-none">
        <div className="bg-line h-11 w-3/4 rounded-md" />
        <div className="bg-line/70 mt-5 h-5 w-full rounded" />
        <div className="bg-line/70 mt-2 h-5 w-5/6 rounded" />
        <div className="mt-12 grid gap-3 sm:grid-cols-2">
          <div className="bg-paper h-40 rounded-[10px]" />
          <div className="bg-paper h-40 rounded-[10px]" />
        </div>
        <div className="mt-12 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="bg-paper h-14 rounded-lg" />
          ))}
        </div>
      </div>
    </main>
  );
}
