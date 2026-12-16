import { beforeEach, describe, expect, it, vi } from "vitest";

const findUser = vi.fn();
const findStore = vi.fn();
vi.mock("./db", () => ({ db: { user: { findUnique: (a: unknown) => findUser(a) }, store: { findFirst: () => findStore() } } }));
vi.mock("./env", () => ({ env: () => ({ ADMIN_SECRET: "secret-de-test-0123456789" }) }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const { createSessionToken, isSessionLive, sessionUserId } = await import("./admin-auth");
const changedAt = (date: Date | null) => findUser.mockResolvedValue({ sessionsValidAfter: date });

describe("sessions admin", () => {
  beforeEach(() => vi.resetAllMocks());

  it("garde l'identité du compte dans le jeton", async () => {
    expect(sessionUserId(createSessionToken("user-a"))).toBe("user-a");
    changedAt(null);
    expect(await isSessionLive(createSessionToken("user-a"))).toBe(true);
  });

  it("refuse de changer l'identité d'un jeton", async () => {
    const forged = createSessionToken("user-a").replace("user-a", "user-b");
    expect(sessionUserId(forged)).toBeUndefined();
    expect(await isSessionLive(forged)).toBe(false);
    expect(findUser).not.toHaveBeenCalled();
  });

  it("refuse un jeton émis avant le changement de mot de passe", async () => {
    const token = createSessionToken("user-a");
    changedAt(new Date(Date.now() + 5_000));
    expect(await isSessionLive(token)).toBe(false);
  });

  it("accepte le jeton réémis au moment du changement", async () => {
    changedAt(new Date());
    expect(await isSessionLive(createSessionToken("user-a"))).toBe(true);
  });

  it("refuse le jeton d'un compte supprimé", async () => {
    findUser.mockResolvedValue(null);
    expect(await isSessionLive(createSessionToken("parti"))).toBe(false);
  });
});
