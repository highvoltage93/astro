import type { FastifyInstance } from "fastify";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../prisma/client";
import { getOptionalAuthUser } from "../auth/service";

export const reviewInput = z.object({
  verdict: z.enum(["confirmed", "not-confirmed", "uncertain"]), notes: z.string().max(20000),
  windowDays: z.union([z.literal(0), z.literal(7), z.literal(30), z.literal(90)]),
  timezone: z.enum(["Europe/Kyiv", "UTC"]), eventRevision: z.number().int().positive(), revision: z.number().int().min(0)
}).strict();
type Params = { id: string; eventId: string; forecastId: string };
export async function reviewContext(tx: Prisma.TransactionClient, params: Params, ownerUserId: string) {
  const event = await tx.clientEvent.findFirst({ where: { id: params.eventId, clientId: params.id, client: { ownerUserId } }, select: { revision: true } });
  if (!event) return null;
  const forecast = await tx.savedForecast.findFirst({ where: { id: params.forecastId, ownerUserId, kind: { not: "synastry" }, clientLinks: { some: { clientId: params.id } } }, select: { id: true } });
  return forecast ? event : null;
}

export async function registerClientReviewRoutes(app: FastifyInstance, deps = { database: prisma, authenticate: getOptionalAuthUser }) {
  const path = "/:id/events/:eventId/reviews/:forecastId";
  app.get<{ Params: Params }>(path, async (request, reply) => {
    const user = await deps.authenticate(request);
    if (!user || user.role !== "ADMIN") return reply.code(403).send({ message: "Доступ заборонено." });
    if (!await reviewContext(deps.database, request.params, user.id)) return reply.code(404).send({ message: "Подія або прив’язаний прогноз недоступні." });
    const { eventId, forecastId } = request.params;
    const review = await deps.database.clientEventReview.findUnique({ where: { eventId_forecastId: { eventId, forecastId } } });
    return { review };
  });
  app.put<{ Params: Params }>(path, { bodyLimit: 131072 }, async (request, reply) => {
    const user = await deps.authenticate(request);
    if (!user || user.role !== "ADMIN") return reply.code(403).send({ message: "Доступ заборонено." });
    const parsed = reviewInput.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Перевірте оцінку та коментар." });
    try {
      const result = await deps.database.$transaction(async (tx) => {
        const context = await reviewContext(tx, request.params, user.id);
        if (!context) return { status: 404, message: "Подія або прив’язаний прогноз недоступні." };
        if (context.revision !== parsed.data.eventRevision) return { status: 409, message: "Подію змінено. Оновіть історію подій і відкрийте зіставлення знову." };
        const { eventId, forecastId } = request.params;
        const where = { eventId_forecastId: { eventId, forecastId } };
        const before = await tx.clientEventReview.findUnique({ where });
        if ((before?.revision ?? 0) !== parsed.data.revision) return { status: 409, message: "Висновок уже змінено. Перечитайте його перед збереженням." };
        const { revision, ...data } = parsed.data;
        const review = before ? await tx.clientEventReview.update({ where, data: { ...data, revision: { increment: 1 } } })
          : await tx.clientEventReview.create({ data: { ...data, eventId, forecastId } });
        return { status: 200, review };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return reply.code(result.status).send("review" in result ? { review: result.review } : { message: result.message });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2034", "P2002", "P2003"].includes(error.code)) return reply.code(409).send({ message: "Дані змінилися. Оновіть висновок і повторіть." });
      throw error;
    }
  });
}
