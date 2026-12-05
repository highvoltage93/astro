import { calculateRectification } from "@astroprocessor/astrology-core";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getOptionalAuthUser } from "../auth/service";
import { env } from "../config/env";
import { natalPreviewSchema } from "./schemas";

export const rectificationSchema = z.object({
  natal: natalPreviewSchema,
  sex: z.enum(["female", "male"]),
  event: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/),
    timezone: z.string().min(1).max(100),
    latitude: z.number().min(-89).max(89), longitude: z.number().min(-180).max(180)
  }).strict()
}).strict();

export async function registerRectificationRoutes(app: FastifyInstance) {
  app.post("/charts/rectification", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (!await getOptionalAuthUser(request)) return reply.code(401).send({ message: "Увійдіть до акаунта." });
    const parsed = rectificationSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Перевірте дані ректифікації.", issues: parsed.error.flatten() });
    try { return calculateRectification({ ...parsed.data, ephemerisPath: env.swissEphEphePath }); }
    catch (error) { return reply.code(422).send({ message: error instanceof Error ? error.message : "Не вдалося розрахувати кандидати часу." }); }
  });
}
