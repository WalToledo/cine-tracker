import "./env";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

const dbUrl = new URL(process.env.DATABASE_URL!);

// La URL se desarma a mano, así que la query string se pierde: sin esto, un
// `?ssl-mode=REQUIRED` de un MySQL gestionado (Aiven y compañía exigen TLS) se
// descartaría en silencio y el handshake fallaría sin nombrar la causa.
const sslMode = dbUrl.searchParams.get("ssl-mode") ?? dbUrl.searchParams.get("sslmode");
const requiresSsl =
  dbUrl.searchParams.get("ssl") === "true" ||
  (sslMode !== null && sslMode.toUpperCase() !== "DISABLED");

const adapter = new PrismaMariaDb({
  host: dbUrl.hostname,
  port: dbUrl.port ? Number(dbUrl.port) : 3306,
  user: decodeURIComponent(dbUrl.username),
  password: decodeURIComponent(dbUrl.password),
  database: dbUrl.pathname.replace(/^\//, ""),
  ssl: requiresSsl,
  // El driver abre hasta 10 conexiones por pool. En Vercel cada instancia de la
  // función tiene el suyo y el plan gratuito de la base admite ~20 en total: con
  // el valor por defecto bastan dos instancias despiertas para agotarlas y que
  // todo responda con un pool timeout que parece la base caída.
  connectionLimit: 2,
});

// El módulo puede reevaluarse dentro de la misma instancia serverless, y cada
// `new PrismaClient` estrena pool sin cerrar el anterior. Guardarlo en `globalThis`
// —también en producción, que es donde importa— hace que se reutilice.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

globalForPrisma.prisma = prisma;

export default prisma;
