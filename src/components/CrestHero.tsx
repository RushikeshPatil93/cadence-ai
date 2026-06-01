export default function CrestHero() {
  return (
    <div className="flex flex-col items-end gap-2 mr-24 lg:mr-48">
      <img
        src="/Cadence-logo.png"
        alt="Cadence.ai"
        className="w-72 h-auto object-contain"
      />
      <span className="font-mono text-xs text-slate-500 uppercase tracking-[0.25em] mr-4 lg:mr-6">
        Personalized at scale
      </span>
    </div>
  );
}
