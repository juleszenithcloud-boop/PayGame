export async function register() {
  // Import conditionnel : rien de Node (Prisma) dans le runtime edge.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startServer } = await import("./instrumentation-node");
    startServer();
  }
}
