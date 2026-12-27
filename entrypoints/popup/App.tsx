export default function App() {
  return (
    <div className="box-border min-h-[600px] w-[400px] px-3 pb-3">
      <header className="flex h-14 items-center px-2">
        <h1 className="m-0 text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">Fumes</h1>
      </header>
      <section className="rounded-[24px] bg-[var(--card)] px-5 py-[18px]">
        <h2 className="m-0 text-[20px] leading-[25px] font-semibold tracking-[-0.015em]">Nothing tracked yet</h2>
        <p className="mt-2 mb-0 text-[var(--dim)]">Choose the tools you use, then Fumes can show how much room is left.</p>
      </section>
    </div>
  );
}
