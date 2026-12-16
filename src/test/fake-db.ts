/**
 * Mini-base en mémoire imitant le sous-ensemble de l'API Prisma utilisé par le moteur de livraison.
 * Permet des tests d'intégration sans PostgreSQL. Ne couvre QUE ce que le moteur appelle.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
type Model = "order" | "orderItem" | "player" | "package" | "packageCommand" | "packageServer" | "gameServer" | "deliveryJob" | "coupon" | "subscription" | "store" | "creatorCode" | "creatorCommission" | "walletTransaction" | "webhookEndpoint" | "webhookDelivery" | "webhookAttempt" | "apiKey";

const MODELS: Model[] = ["order", "orderItem", "player", "package", "packageCommand", "packageServer", "gameServer", "deliveryJob", "coupon", "subscription", "store", "creatorCode", "creatorCommission", "walletTransaction", "webhookEndpoint", "webhookDelivery", "webhookAttempt", "apiKey"];

// Relations : `one` = clé étrangère sur la ligne ; `many` = clé étrangère sur les enfants.
const RELATIONS: Record<string, Record<string, { model: Model; fk: string; many?: boolean }>> = {
  deliveryJob: { order: { model: "order", fk: "orderId" }, server: { model: "gameServer", fk: "serverId" } },
  order: { player: { model: "player", fk: "playerId" }, recipient: { model: "player", fk: "recipientId" }, items: { model: "orderItem", fk: "orderId", many: true } },
  orderItem: { package: { model: "package", fk: "packageId" } },
  package: { commands: { model: "packageCommand", fk: "packageId", many: true }, servers: { model: "packageServer", fk: "packageId", many: true } },
  subscription: { player: { model: "player", fk: "playerId" } },
  webhookDelivery: { endpoint: { model: "webhookEndpoint", fk: "endpointId" } },
};

let seq = 0;
const nextId = () => `id_${++seq}`;
const isPlain = (v: unknown) => v !== null && typeof v === "object" && !(v instanceof Date) && !Array.isArray(v);
const cmp = (a: any, b: any) => (a instanceof Date ? a.getTime() : a) - (b instanceof Date ? b.getTime() : b);
const eq = (a: any, b: any) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b);

const DEFAULTS: Partial<Record<Model, () => Row>> = {
  deliveryJob: () => ({
    status: "QUEUED", attempts: 0, availableAt: new Date(), lockedAt: null, deliveredAt: null,
    executionLog: null, requireOnline: false, packageCommandId: null, trigger: "PURCHASE", createdAt: new Date(),
  }),
  webhookDelivery: () => ({ status: "PENDING", attempts: 0, nextAttemptAt: new Date(), lockedAt: null, deliveredAt: null }),
  creatorCommission: () => ({ status: "EARNED", reversedAt: null }),
  subscription: () => ({ status: "ACTIVE", cancelAtPeriodEnd: false, createdAt: new Date() }),
};

class FakeDb {
  tables: Record<Model, Row[]> = Object.fromEntries(MODELS.map((m) => [m, []])) as any;

  /** Pas d'isolation réelle, mais un rollback en cas d'erreur (suffisant pour la logique testée ici). */
  async $transaction<T>(fn: (tx: this) => Promise<T>): Promise<T> {
    const snapshot = MODELS.map((m) => [m, this.tables[m].map((row) => [row, { ...row }] as const)] as const);
    try {
      return await fn(this);
    } catch (err) {
      for (const [m, rows] of snapshot) this.tables[m] = rows.map(([row, copy]) => Object.assign(row, copy));
      throw err;
    }
  }

  reset() {
    for (const m of MODELS) this.tables[m] = [];
  }

  /** Insère directement une ligne (jeu de données de test). */
  seed(model: Model, row: Row): Row {
    const full = { id: nextId(), ...DEFAULTS[model]?.(), ...row };
    this.tables[model].push(full);
    return full;
  }

  private rel(model: Model, row: Row, key: string): any {
    const r = RELATIONS[model]?.[key];
    if (!r) return undefined;
    return r.many
      ? this.tables[r.model].filter((c) => c[r.fk] === row.id)
      : (this.tables[r.model].find((x) => x.id === row[r.fk]) ?? null);
  }

  private matches(model: Model, row: Row, where: Row = {}): boolean {
    return Object.entries(where).every(([k, v]) => {
      if (v === undefined) return true;
      if (k === "OR") return (v as Row[]).some((w) => this.matches(model, row, w));
      if (k === "AND") return (v as Row[]).every((w) => this.matches(model, row, w));
      if (RELATIONS[model]?.[k]) {
        const related = this.rel(model, row, k);
        return related ? this.matches(RELATIONS[model]![k]!.model, related, v) : false;
      }
      const val = row[k];
      if (!isPlain(v)) return eq(val, v);
      return Object.entries(v as Row).every(([op, arg]) => {
        switch (op) {
          case "in": return (arg as any[]).some((a) => eq(a, val));
          case "lt": return val != null && cmp(val, arg) < 0;
          case "lte": return val != null && cmp(val, arg) <= 0;
          case "gt": return val != null && cmp(val, arg) > 0;
          case "gte": return val != null && cmp(val, arg) >= 0;
          case "not": return !eq(val, arg);
          case "equals": return eq(val, arg);
          case "has": return Array.isArray(val) && val.includes(arg);
          default: throw new Error(`fake-db: opérateur non supporté « ${op} »`);
        }
      });
    });
  }

  private applyData(row: Row, data: Row) {
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) continue;
      if (isPlain(v) && "increment" in v) row[k] = (row[k] ?? 0) + (v as any).increment;
      else if (isPlain(v) && "decrement" in v) row[k] = (row[k] ?? 0) - (v as any).decrement;
      else row[k] = v;
    }
  }

  private withInclude(model: Model, row: Row, include?: Row): Row {
    if (!include) return { ...row };
    const out = { ...row };
    for (const [k, spec] of Object.entries(include)) {
      const r = RELATIONS[model]?.[k];
      if (!r || !spec) continue;
      const sub = spec === true ? {} : (spec as Row);
      if (r.many) {
        out[k] = this.tables[r.model]
          .filter((c) => c[r.fk] === row.id && this.matches(r.model, c, sub.where))
          .map((c) => this.withInclude(r.model, c, sub.include));
      } else {
        const related = this.tables[r.model].find((x) => x.id === row[r.fk]);
        out[k] = related ? this.withInclude(r.model, related, sub.include) : null;
      }
    }
    return out;
  }

  private delegate(model: Model) {
    const t = () => this.tables[model];
    const find = (where?: Row) => t().filter((r) => this.matches(model, r, where));
    const self = this;
    const api = {
      findMany: async (a: Row = {}) => {
        let rows = find(a.where);
        if (a.orderBy) {
          const [[field, dir]] = Object.entries(Array.isArray(a.orderBy) ? a.orderBy[0] : a.orderBy) as [[string, string]];
          rows = [...rows].sort((x, y) => cmp(x[field], y[field]) * (dir === "desc" ? -1 : 1));
        }
        if (a.take) rows = rows.slice(0, a.take);
        return rows.map((r) => self.withInclude(model, r, a.include));
      },
      findFirst: async (a: Row = {}) => (await api.findMany({ ...a, take: 1 }))[0] ?? null,
      findUnique: async (a: Row) => (await api.findMany({ ...a, take: 1 }))[0] ?? null,
      findUniqueOrThrow: async (a: Row) => {
        const r = await api.findUnique(a);
        if (!r) throw new Error(`fake-db: ${model} introuvable`);
        return r;
      },
      count: async (a: Row = {}) => find(a.where).length,
      create: async ({ data }: Row) => {
        const row = { id: nextId(), createdAt: new Date(), ...DEFAULTS[model]?.(), ...data };
        t().push(row);
        return { ...row };
      },
      createMany: async ({ data, skipDuplicates }: Row) => {
        let count = 0;
        for (const d of data as Row[]) {
          if (skipDuplicates && d.dedupeKey && t().some((r) => r.dedupeKey === d.dedupeKey)) continue;
          if (d.dedupeKey && t().some((r) => r.dedupeKey === d.dedupeKey)) throw new Error("fake-db: contrainte unique dedupeKey");
          await api.create({ data: d });
          count++;
        }
        return { count };
      },
      update: async ({ where, data, include }: Row) => {
        const row = find(where)[0];
        if (!row) throw new Error(`fake-db: update ${model} introuvable`);
        self.applyData(row, data);
        return self.withInclude(model, row, include);
      },
      updateMany: async ({ where, data }: Row) => {
        const rows = find(where);
        rows.forEach((r) => self.applyData(r, data));
        return { count: rows.length };
      },
      deleteMany: async ({ where }: Row = {}) => {
        const rows = find(where);
        this.tables[model] = t().filter((r) => !rows.includes(r));
        return { count: rows.length };
      },
      groupBy: async ({ by, where }: Row) => {
        const groups = new Map<string, { key: Row; n: number }>();
        for (const r of find(where)) {
          const key = Object.fromEntries((by as string[]).map((f) => [f, r[f]]));
          const id = JSON.stringify(key);
          groups.set(id, { key, n: (groups.get(id)?.n ?? 0) + 1 });
        }
        return [...groups.values()].map((g) => ({ ...g.key, _count: g.n }));
      },
    };
    return api;
  }

  order = this.delegate("order");
  orderItem = this.delegate("orderItem");
  player = this.delegate("player");
  package = this.delegate("package");
  packageCommand = this.delegate("packageCommand");
  packageServer = this.delegate("packageServer");
  gameServer = this.delegate("gameServer");
  deliveryJob = this.delegate("deliveryJob");
  coupon = this.delegate("coupon");
  subscription = this.delegate("subscription");
  store = this.delegate("store");
  creatorCode = this.delegate("creatorCode");
  creatorCommission = this.delegate("creatorCommission");
  walletTransaction = this.delegate("walletTransaction");
  webhookEndpoint = this.delegate("webhookEndpoint");
  webhookDelivery = this.delegate("webhookDelivery");
  webhookAttempt = this.delegate("webhookAttempt");
  apiKey = this.delegate("apiKey");
}

export const fakeDb = new FakeDb();
