export interface Category {
  slug: string;
  label: string;
  image: string;
}

/** Store categories. Images live in /public/brand. */
export const CATEGORIES: Category[] = [
  { slug: "mens-fashion", label: "Men", image: "/brand/cat-mens.jpg" },
  { slug: "womens-fashion", label: "Women", image: "/brand/cat-womens.jpg" },
  { slug: "childrens-fashion", label: "Kids", image: "/brand/cat-kids.jpg" },
  { slug: "shoes", label: "Shoes", image: "/brand/cat-shoes.jpg" },
  { slug: "sneakers", label: "Sneakers", image: "/brand/cat-sneakers.jpg" },
  { slug: "accessories", label: "Accessories", image: "/brand/cat-accessories.jpg" },
  { slug: "teen-fashion", label: "Teens", image: "/brand/sample-hoodie-black.jpg" },
  { slug: "sportswear", label: "Sportswear", image: "/brand/sample-track-jacket.jpg" }
];

export const categoryLabel = (slug?: string) =>
  CATEGORIES.find((c) => c.slug === slug)?.label ?? (slug ? slug.replaceAll("-", " ") : "All products");
