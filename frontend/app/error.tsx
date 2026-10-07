//used for handling the "backend is down" case
"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="app">
      <h2>Something went wrong</h2>
      <p>{error.message || 'Could not load tasks.'}</p>
      <button className="btn" onClick={() => reset()}>Try again</button>
    </div>
  );
}