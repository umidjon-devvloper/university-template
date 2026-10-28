import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const u = await getSessionUser();
  if (u) {
    if (u.role === "ADMIN") redirect("/admin");
    if (u.role === "TEACHER") redirect("/teacher");
    if (u.role === "STUDENT") redirect("/student");
  }
  return (
    <main className="max-w-4xl mx-auto px-6 py-16">
      <h1 className="text-4xl font-bold tracking-tight">Smart Template Platform</h1>
      <p className="mt-4 text-lg text-gray-600">
        Universitet professor-oʻqituvchilari va talabalari uchun hujjat shablonlarini boshqarish, avtomatik tayyorlash va tekshirish.
      </p>
      <div className="mt-10 flex gap-3">
        <Link href="/login" className="btn btn-primary">Tizimga kirish</Link>
        <Link href="/register" className="btn btn-secondary">Roʻyxatdan oʻtish</Link>
      </div>
      <div className="mt-12 grid md:grid-cols-3 gap-4">
        <Feature title="Shablon kutubxonasi" desc="Word va Excel shablonlarini yuklang, versiyalarni saqlang." />
        <Feature title="Avtomatik generatsiya" desc="Talabalar yuborgan ma'lumotlar sizning shabloningizga joylashadi." />
        <Feature title="Bitta boshqaruv paneli" desc="Hamma topshiriqlarni koʻring, baholang va eksport qiling." />
      </div>
    </main>
  );
}

function Feature({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="card">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-gray-600">{desc}</p>
    </div>
  );
}
