
export const API_BASE_URL = (() => {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) throw new Error('NEXT_PUBLIC_API_URL environment variable is required but was not set.');
  return url.replace(/\/$/, '');
})();