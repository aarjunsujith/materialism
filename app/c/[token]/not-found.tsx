import Link from "next/link";

export default function SharedCanvasNotFound() {
  return <main className="not-found"><span>materialism</span><h1>This canvas is private again.</h1><p>The owner may have disabled its view link.</p><Link href="/">Explore the original canvas</Link></main>;
}
