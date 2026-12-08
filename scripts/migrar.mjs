// Aplica las migraciones de prisma/migrations antes del build (Hostinger).
// Se salta en CI o si DATABASE_URL no apunta a una base MySQL/MariaDB real.
import { execSync } from "node:child_process";

const url = process.env.DATABASE_URL ?? "";
if (process.env.CI || process.env.SKIP_MIGRATE || !/^mysql:\/\//.test(url)) {
  console.log("[migrar] sin migraciones (CI o sin DATABASE_URL de MySQL)");
} else {
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
}
