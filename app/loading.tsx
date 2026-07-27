export default function Loading() {
  return (
    <div className="material-loading" role="status" aria-live="polite">
      <span className="loading-wordmark">materialism</span>
      <div className="loading-constellation" aria-hidden="true">
        <i /><i /><i /><i /><i />
      </div>
      <span className="sr-only">Loading your objects</span>
    </div>
  );
}
