import { Link } from "react-router-dom";
import { Product } from "@/types";
import { kes } from "@/lib/utils";

export function ProductCard({ product }: { product: Product & { id: string } }) {
  const price = product.discountedPriceKes ?? product.priceKes;
  return (
    <Link to={`/product/${product.id}`} className="group block">
      <div className="aspect-[3/4] bg-white overflow-hidden">
        {product.images?.[0]?.url ? (
          <img src={product.images[0].url} alt={product.name}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500" />
        ) : (
          <div className="w-full h-full bg-obsidian/5" />
        )}
      </div>
      <div className="pt-3 text-sm">
        <p className="font-medium truncate">{product.name}</p>
        <p className="text-stone">{kes(price)}</p>
      </div>
    </Link>
  );
}
