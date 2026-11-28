import { Link } from "react-router-dom";
export default function NotFound() {
  return (
    <section className="max-w-md mx-auto px-4 md:px-6 py-16 md:py-32 text-center">
      <h1 className="font-display text-6xl mb-4">404</h1>
      <p className="text-stone mb-8">This page does not exist.</p>
      <Link to="/" className="underline hover:text-champagne">Back to home</Link>
    </section>
  );
}
