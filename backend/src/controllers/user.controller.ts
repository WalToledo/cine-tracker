import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma";
import { WatchStatus } from "../generated/prisma/enums";
import { publicUserSelect, uniqueConflictError } from "../lib/user";
import type { ChangePasswordBody, UpdateProfileBody } from "../schemas/user.schema";

export async function getProfile(req: Request, res: Response) {
  const userId = req.user!.id;

  // Tres `count` en lugar de un `groupBy`: el agrupado sólo devuelve los estados
  // que tienen filas, así que un usuario nuevo obtendría un array vacío y habría
  // que plegarlo a ceros. El coste es el mismo y van en un único viaje.
  const [user, pending, watched, reviews] = await prisma.$transaction([
    prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect }),
    prisma.watchlistItem.count({ where: { userId, status: WatchStatus.PENDING } }),
    prisma.watchlistItem.count({ where: { userId, status: WatchStatus.WATCHED } }),
    prisma.review.count({ where: { userId } }),
  ]);

  // El token puede seguir siendo válido aunque la cuenta ya no exista.
  if (!user) {
    return res.status(404).json({ error: "user not found" });
  }

  return res.status(200).json({ user, stats: { watched, pending, reviews } });
}

export async function updateProfile(req: Request<never, unknown, UpdateProfileBody>, res: Response) {
  const userId = req.user!.id;
  // Zod omite del resultado las claves que no venían, así que el body validado ya
  // es exactamente el `data` del update.
  const data = req.body;

  const existing = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!existing) {
    return res.status(404).json({ error: "user not found" });
  }

  if (data.username !== undefined) {
    // La comparación se hace por id, nunca por texto: como la collation ignora
    // las mayúsculas, cambiar sólo la capitalización del username propio casa con
    // la fila de uno mismo y debe permitirse.
    const owner = await prisma.user.findUnique({
      where: { username: data.username },
      select: { id: true },
    });
    if (owner && owner.id !== userId) {
      return res.status(409).json({ error: "username already taken" });
    }
  }

  let user;
  try {
    user = await prisma.user.update({ where: { id: userId }, data, select: publicUserSelect });
  } catch (err) {
    const conflict = uniqueConflictError(err);
    if (conflict) {
      return res.status(409).json({ error: conflict });
    }
    throw err;
  }

  return res.status(200).json({ user });
}

/**
 * Cambiar la contraseña no reemite la cookie: el JWT no deriva de la contraseña,
 * así que sigue siendo válido y la sesión no se interrumpe.
 */
export async function changePassword(
  req: Request<never, unknown, ChangePasswordBody>,
  res: Response,
) {
  const userId = req.user!.id;
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, password: true },
  });

  // El token puede seguir siendo válido aunque la cuenta ya no exista.
  if (!user) {
    return res.status(404).json({ error: "user not found" });
  }

  // 400 y no 401 a propósito: la sesión es válida, lo que está mal es un campo del
  // formulario. Con un 401 el frontend daría la cookie por muerta y echaría al
  // usuario a `/login` por una errata al teclear.
  const isValid = await bcrypt.compare(currentPassword, user.password);
  if (!isValid) {
    return res.status(400).json({ error: "current password is incorrect" });
  }

  // Se compara contra el hash y no con `currentPassword`: así también cubre el
  // caso de reenviar la misma contraseña escrita de otra forma equivalente.
  const isSame = await bcrypt.compare(newPassword, user.password);
  if (isSame) {
    return res.status(400).json({ error: "new password must be different from the current one" });
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: userId }, data: { password: hashedPassword } });

  // Sin cuerpo: nada de lo que la UI muestra del usuario ha cambiado.
  return res.status(204).send();
}
