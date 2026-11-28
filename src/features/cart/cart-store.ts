import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CartItem } from "@/types";

interface CartState {
  items: CartItem[];
  add: (item: CartItem) => void;
  remove: (productId: string, variantId: string) => void;
  setQty: (productId: string, variantId: string, qty: number) => void;
  clear: () => void;
  count: () => number;
  subtotal: () => number;
}

export const useCartStore = create<CartState>()(persist(
  (set, get) => ({
    items: [],
    add: (incoming) => {
      const items = [...get().items];
      const i = items.findIndex(x => x.productId === incoming.productId && x.variantId === incoming.variantId);
      if (i >= 0) items[i] = { ...items[i], qty: items[i].qty + incoming.qty };
      else items.push(incoming);
      set({ items });
    },
    remove: (pid, vid) => set({ items: get().items.filter(x => !(x.productId === pid && x.variantId === vid)) }),
    setQty: (pid, vid, qty) => set({
      items: get().items.map(x => (x.productId === pid && x.variantId === vid) ? { ...x, qty: Math.max(1, qty) } : x)
    }),
    clear: () => set({ items: [] }),
    count: () => get().items.reduce((n, i) => n + i.qty, 0),
    subtotal: () => get().items.reduce((n, i) => n + i.qty * i.unitPriceKes, 0)
  }),
  { name: "avenza-cart" }
));
