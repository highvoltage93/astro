CREATE TABLE "client_event_reviews" (
  "eventId" TEXT NOT NULL REFERENCES "client_events"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "forecastId" TEXT NOT NULL REFERENCES "saved_forecasts"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "verdict" TEXT NOT NULL CHECK ("verdict" IN ('confirmed', 'not-confirmed', 'uncertain')),
  "notes" TEXT NOT NULL DEFAULT '',
  "windowDays" INTEGER NOT NULL CHECK ("windowDays" IN (0, 7, 30, 90)),
  "timezone" TEXT NOT NULL CHECK ("timezone" IN ('Europe/Kyiv', 'UTC')),
  "eventRevision" INTEGER NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("eventId", "forecastId")
);
CREATE INDEX "client_event_reviews_forecastId_idx" ON "client_event_reviews"("forecastId");
