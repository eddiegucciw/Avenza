export function Footer() {
  return (
    <footer className="border-t border-obsidian/10 bg-white">
      <div className="max-w-container mx-auto px-6 py-10 text-sm text-stone flex flex-col md:flex-row justify-between gap-4">
        <span className="font-display text-lg tracking-[0.25em] text-obsidian">AVENZA</span>
        <span>Style without boundaries.</span>
        <span>© {new Date().getFullYear()} AVENZA</span>
      </div>
    </footer>
  );
}
