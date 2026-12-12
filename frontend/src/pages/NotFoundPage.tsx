import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <section>
      <h1>404 - Page Not Found</h1>
      <p>The page you requested does not exist.</p>
      <p>
        <Link to="/">Go back home</Link>
      </p>
    </section>
  );
}
