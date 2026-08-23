# Deployment en Vercel

Guía del primer despliegue de CineTracker. Todo vive en **un único proyecto de Vercel**:
el frontend como sitio estático y el backend de Express como función serverless bajo
`/api`. Comparten dominio a propósito — así la cookie de sesión (`HttpOnly`,
`sameSite: "lax"`) sigue viajando sin tocar nada, cosa que dejaría de pasar si el
frontend y la API quedaran en dominios distintos.

El orden importa: la base tiene que existir y tener las tablas **antes** del primer
deploy, o la app arranca contra una base vacía.

---

## 1. Crear la base de datos

Tu MySQL local no sirve en producción: corre en tu máquina, y el servidor de Vercel no
puede alcanzarlo. Hace falta un MySQL gestionado, accesible por internet.

Cualquier proveedor sirve mientras cumpla dos cosas: acepte conexiones TLS y te dé una
URL estable. Una opción con plan gratuito permanente es **Aiven for MySQL** (1 GB de
storage, 1 GB de RAM y un límite de ~20 conexiones simultáneas; el servicio se apaga
tras un período largo de inactividad). PlanetScale ya no tiene plan gratuito.

Al crear el servicio vas a obtener una URL con esta forma:

```
mysql://avnadmin:CONTRASEÑA@mysql-xxxx.aivencloud.com:23456/defaultdb?ssl-mode=REQUIRED
```

**Conservá el `?ssl-mode=REQUIRED`.** `backend/src/lib/prisma.ts` lee ese parámetro para
activar TLS en el adaptador; sin él el handshake falla con un error que no menciona el
certificado.

---

## 2. Aplicar las migraciones

La base remota nace vacía: no tiene `User`, ni `Review`, ni `WatchlistItem`. Hay que
crear el esquema una vez, desde tu máquina, apuntando a esa URL.

> Corré esto en una **terminal externa**, no dentro de una sesión de Claude Code: el
> guard de Prisma bloquea los comandos de migración ahí.

```bash
cd backend
DATABASE_URL="mysql://...la-url-de-produccion..." npx prisma migrate deploy
```

En PowerShell:

```powershell
cd backend
$env:DATABASE_URL="mysql://...la-url-de-produccion..."
npx prisma migrate deploy
```

`migrate deploy` sólo aplica las migraciones que ya están en `prisma/migrations/`; nunca
genera migraciones nuevas ni borra datos, que es justo lo que querés contra producción
(`migrate dev`, en cambio, puede resetear la base — no lo uses acá).

**Esto se repite con cada migración nueva que agregues al proyecto.**

---

## 3. Importar el repositorio en Vercel

1. En [vercel.com](https://vercel.com), *Add New → Project*, y elegí el repo.
2. **Root Directory**: la raíz del repositorio (no `frontend/` ni `backend/`).
3. El resto lo fija `vercel.json` y no hay que tocarlo:
   - `buildCommand`: `npm run build:backend && npm run build:frontend` — el backend
     compila primero porque `api/index.js` depende de `backend/dist`.
   - `outputDirectory`: `frontend/dist`.
   - el rewrite que manda todo lo que no empieza por `/api/` a `index.html`, para que
     el `BrowserRouter` sobreviva a un refresh en `/watchlist`.
4. **No despliegues todavía**: cargá primero las variables del paso siguiente.

El `npm install` de la raíz instala ambos workspaces y dispara el `postinstall` del
backend (`prisma generate`), que es lo que crea `src/generated/prisma` — está
gitignoreado y por eso tiene que regenerarse en cada build.

---

## 4. Cargar las variables de entorno

En *Settings → Environment Variables*, para el entorno **Production**:

| Variable | Valor | Notas |
|---|---|---|
| `DATABASE_URL` | la URL del paso 1 | con `?ssl-mode=REQUIRED` |
| `JWT_SECRET` | una cadena larga y aleatoria | **distinta** de la de desarrollo |
| `TMDB_API_KEY` | tu API Key v3 de TMDB | si falta, la app sirve el catálogo mock |
| `FRONTEND_URL` | `https://tu-proyecto.vercel.app` | sin barra final |
| `VITE_API_URL` | `/api` | ruta relativa: mantiene el mismo origen |

`NODE_ENV=production` lo pone Vercel solo — no la declares. De ella depende el flag
`secure` de la cookie de sesión.

`FRONTEND_URL` sólo la conocés después del primer deploy, cuando Vercel asigna el
dominio. Podés desplegar, copiarla y volver a desplegar.

---

## 5. Verificar

En este orden, porque cada paso descarta una causa distinta:

1. `https://<dominio>/api/health` → `{"status":"ok"}`. Prueba que el rewrite llega a la
   función **y** que `env.ts` encontró sus variables: si falta `DATABASE_URL` o
   `JWT_SECRET`, el módulo revienta al importarse y esto responde 500.
2. Registrá un usuario. En DevTools → *Application → Cookies* tiene que aparecer
   `cinetracker_token` con `HttpOnly`, `Secure` y `SameSite=Lax`.
3. Entrá a `/watchlist` y refrescá con F5. Si da 404, falla el rewrite del SPA.
4. Mirá la portada: si las películas son las de siempre y no cambian nunca, es el
   catálogo mock y `TMDB_API_KEY` no llegó al entorno.

Si algo falla, los logs están en *Deployments → el deploy → Functions*.

---

## Dos bases, dos vidas

- La **de desarrollo** corre en tu máquina, con datos de prueba que podés borrar.
- La **de producción** tiene usuarios reales.

No apuntes nunca la app local a la de producción "para probar algo": las suites del
backend golpean MySQL de verdad y borran datos. Para tests está `.env.test`.

## Cosas que sorprenden la primera vez

- **La primera petición tras un rato puede tardar o fallar.** Si el plan gratuito de la
  base se apaga por inactividad, tiene que despertar. No es un error de tu código.
- **Un `pool timeout` de Prisma casi nunca significa "la base está caída".** Suele ser un
  handshake TLS o de autenticación que falló.
- **Las conexiones son un recurso escaso.** `lib/prisma.ts` limita el pool a 2 por
  instancia justamente por eso; subir ese número contra un plan gratuito es la forma más
  rápida de tirar la app cuando entran varias visitas a la vez.
