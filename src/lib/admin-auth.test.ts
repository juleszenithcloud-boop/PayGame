import { beforeEach, describe, expect, it, vi } from "vitest";

const findFirst = vi.fn();
vi.mock("./db", () => ({ db: { store: { findFirst: () => findFirst() } } }));
vi.mock("./env", () => ({ env: () => ({ ADMIN_SECRET: "secret-de-test-0123456789" }) }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const { createSessionToken, isSessionLive } = await import("./admin-auth");
const changedAt = (date: Date | null) => findFirst.mockResolvedValue({ owner: { sessionsValidAfter: date } });

describe("isSessionLive", () => {
  beforeEach(() => findFirst.mockReset());

  it("accepte un jeton quand le mot de passe n'a jamais changé", async () => {
    changedAt(null);
    expect(await isSessionLive(createSessionToken())).toBe(true);
  });

  it("refuse un jeton émis avant le changement de mot de passe", async () => {
    const token = createSessionToken();
    changedAt(new Date(Date.now() + 5_000));
    expect(await isSessionLive(token)).toBe(false);
  });

  it("accepte le jeton réémis au moment du changement", async () => {
    changedAt(new Date());
    expect(await isSessionLive(createSessionToken())).toBe(true);
  });

  it("refuse un jeton falsifié sans interroger la base", async () => {
    expect(await isSessionLive("9999999999.deadbeef")).toBe(false);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
