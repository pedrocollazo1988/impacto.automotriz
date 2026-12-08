import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient };

// El esquema completo lo crean las migraciones de prisma/migrations, que se
// aplican en cada build (scripts/migrar.mjs). Ya no hace falta parchear
// columnas en tiempo de ejecución como en Vercel.
export const prisma = g.prisma ?? new PrismaClient();

// Se conservan como no-op: varias páginas y pruebas los siguen llamando.
export const asegurarEsquema = async (): Promise<void> => {};
export const asegurarColumnasProducto = asegurarEsquema;

if (process.env.NODE_ENV !== "production") g.prisma = prisma;
