export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6">
      <p className="font-mono text-sm text-secondary">v0.1 · self-hosted · 0% commission</p>
      <h1 className="font-heading text-6xl font-bold text-accent">
        Pay<span className="text-primary">Game</span>
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        La boutique in-game open source, rapide et sans commission.
      </p>
    </main>
  );
}
