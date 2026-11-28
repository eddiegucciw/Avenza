import { Link, useNavigate } from "react-router-dom";
import { useCartStore } from "@/features/cart/cart-store";
import { kes } from "@/lib/utils";
import { EmptyState } from "@/components/EmptyState";

export default function Cart() {
  const { items, remove, setQty, subtotal } = useCartStore();
  const nav = useNavigate();

  if (items.length === 0) {
    return (
      <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
        <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">Your cart</h1>
        <EmptyState title="Your cart is empty" description="Browse the shop to add products."
          action={<Link to="/shop" className="underline hover:text-champagne">Continue shopping</Link>} />
      </section>
    );
  }

  return (
    <section className="max-w-container mx-auto px-4 md:px-6 py-6 md:py-12">
      <h1 className="font-display text-3xl md:text-4xl mb-6 md:mb-10">Your cart</h1>
      <div className="grid md:grid-cols-[1fr_360px] gap-10">
        <div className="divide-y divide-obsidian/10 border-y border-obsidian/10">
          {items.map((it) => (
            <div key={`${it.productId}-${it.variantId}`} className="py-5 flex gap-4">
              <div className="w-24 h-32 bg-white overflow-hidden shrink-0">
                {it.image ? <img src={it.image} alt={it.name} className="w-full h-full object-cover" /> : null}
              </div>
              <div className="flex-1">
                <p className="font-medium">{it.name}</p>
                <p className="text-sm text-stone">{it.size} · {it.colour}</p>
                <p className="text-sm mt-1">{kes(it.unitPriceKes)}</p>
                <div className="flex items-center gap-3 mt-3">
                  <input type="number" min="1" value={it.qty}
                    onChange={e => setQty(it.productId, it.variantId, Number(e.target.value))}
                    className="w-20 border border-obsidian/15 bg-white px-2 py-1 text-sm outline-none focus:border-champagne" />
                  <button onClick={() => remove(it.productId, it.variantId)}
                    className="text-sm text-stone hover:text-red-400">Remove</button>
                </div>
              </div>
              <div className="text-right font-medium">{kes(it.unitPriceKes * it.qty)}</div>
            </div>
          ))}
        </div>

        <aside className="border border-obsidian/10 p-6 h-fit bg-white">
          <h2 className="font-display text-xl mb-4">Summary</h2>
          <div className="flex justify-between text-sm mb-2">
            <span className="text-stone">Subtotal</span>
            <span>{kes(subtotal())}</span>
          </div>
          <div className="flex justify-between text-sm mb-6">
            <span className="text-stone">Delivery</span>
            <span>Calculated at checkout</span>
          </div>
          <button onClick={() => nav("/checkout")}
            className="w-full bg-gold text-ink font-semibold rounded-full py-3 text-sm tracking-wide hover:bg-gold-light transition-colors">
            Checkout
          </button>
        </aside>
      </div>
    </section>
  );
}
