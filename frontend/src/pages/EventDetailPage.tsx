import { useParams } from "react-router-dom";

export function EventDetailPage() {
  const { id } = useParams();

  return (
    <section>
      <h1>Event Detail</h1>
      <p>Placeholder page for /events/{id ?? ""}.</p>
    </section>
  );
}
