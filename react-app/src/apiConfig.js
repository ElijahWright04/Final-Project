export const API_BASE_URL =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.app.github.dev')
    ? `https://${window.location.hostname.replace(/-\d+\.app\.github\.dev$/, '-5000.app.github.dev')}`
    : 'http://localhost:5000';
    