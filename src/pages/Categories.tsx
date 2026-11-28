import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";

export default function Categories() {
  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6">
      <h1 className="font-display text-3xl mb-5">Categories</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
        {CATEGORIES.map((c) => (
          <Link key={c.slug} to={`/shop/${c.slug}`}
            className="group relative overflow-hidden rounded-2xl border border-obsidian/10 bg-gradient-to-b from-[#2A2A30] to-[#141417] hover:border-gold">
            <div className="aspect-square overflow-hidden">
              <img src={c.image} alt="" className="h-full w-full object-cover group-hover:scale-105 transition-transform" />
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="font-display text-lg">{c.label}</span>
              <ArrowRight className="w-5 h-5 text-gold" />
            </div>
          </Link>
        ))}
      </div>
      <Link to="/shop" className="btn-gold mt-6 w-full sm:w-auto">Browse all products <ArrowRight className="w-4 h-4" /></Link>
    </section>
  );
}
