/** Alternative à la route HTTP : `npm run cron:expire` (crontab, planificateur de tâches). */
import { db } from "../src/lib/db";
import { expireDueSubscriptions } from "../src/lib/engine/subscriptions";

async function main() {
  const total = { expired: 0, jobsCreated: 0, failed: 0 };
  for (let more = true; more; ) {
    const r = await expireDueSubscriptions();
    total.expired += r.expired;
    total.jobsCreated += r.jobsCreated;
    total.failed += r.failed;
    more = r.more && r.expired > 0;
  }
  console.log(`[cron] abonnements expirés: ${total.expired}, jobs de révocation: ${total.jobsCreated}, échecs: ${total.failed}`);
  if (total.failed) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
