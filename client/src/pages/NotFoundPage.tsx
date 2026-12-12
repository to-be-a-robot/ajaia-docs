import { Link } from 'react-router';

interface NotFoundProps {
  title?: string;
  message?: string;
}

/** The message block alone, for use inside the app layout (e.g. a missing document). */
export function NotFoundMessage({ title = 'Page not found', message = "There's nothing at this address." }: NotFoundProps) {
  return (
    <div className="not-found">
      <h1>{title}</h1>
      <p className="muted">{message}</p>
      <Link to="/">Go to your documents</Link>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <main className="login">
      <NotFoundMessage />
    </main>
  );
}
