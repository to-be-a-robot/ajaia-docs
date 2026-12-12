import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="login">
      <h1>Page not found</h1>
      <p className="muted">There's nothing at this address.</p>
      <Link to="/">Go to your documents</Link>
    </main>
  );
}
