import Link from "next/link";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-lavender px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-3" aria-label="HomeTutorsWorld home">
        <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-white font-display text-xl font-extrabold text-primary">H</span>
        <span className="font-display text-xl font-extrabold text-primary">HOMETUTORSWORLD</span>
      </Link>
      <div className="w-full max-w-[440px] rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">{children}</div>
    </main>
  );
}
