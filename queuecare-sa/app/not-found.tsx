import Link from "next/link";
export default function NotFound() {
  return <main className="p-16 text-center"><h1 className="text-xl font-bold">Page not found</h1><Link href="/" className="text-brand underline">Go home</Link></main>;
}
