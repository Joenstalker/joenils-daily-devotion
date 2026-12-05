export default function Loading() {
  return <main className="loading-shell" aria-label="Loading page" aria-busy="true">
    <div className="loading-bar" />
    <div className="loading-hero" />
    <div className="loading-line" />
    <div className="loading-cards"><div className="loading-card" /><div className="loading-card" /><div className="loading-card" /></div>
  </main>;
}
