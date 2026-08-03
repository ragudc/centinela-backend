import { createHash } from "node:crypto";
import { createLogger } from "@centinela/config";
import { env } from "../../env.js";
import type { AudienceSyncAdapter } from "./types.js";

const logger = createLogger("leads-service:ads-google");

function hashForGoogleCustomerMatch(email: string): string {
  // Normalización según la spec de Google Ads Customer Match: lowercase, sin espacios,
  // luego SHA-256.
  return createHash("sha256")
    .update(email.trim().toLowerCase().replace(/\s+/g, ""))
    .digest("hex");
}

export const googleAdsAdapter: AudienceSyncAdapter = {
  async syncAudience(input) {
    if (!env.GOOGLE_ADS_CUSTOMER_ID || !env.GOOGLE_ADS_DEVELOPER_TOKEN || !env.GOOGLE_ADS_REFRESH_TOKEN) {
      throw new Error(
        "El adaptador de Google Ads requiere GOOGLE_ADS_CUSTOMER_ID, GOOGLE_ADS_DEVELOPER_TOKEN y GOOGLE_ADS_REFRESH_TOKEN en .env",
      );
    }

    const hashedEmails = input.leads
      .map((lead) => lead.email)
      .filter((email): email is string => Boolean(email))
      .map(hashForGoogleCustomerMatch);

    // La API real de Google Ads (OfflineUserDataJobService) requiere: (1) canjear
    // GOOGLE_ADS_DEVELOPER_TOKEN + GOOGLE_ADS_REFRESH_TOKEN por un access token OAuth2 de
    // corta duración, y (2) un flujo asíncrono de 3 pasos (crear job -> agregar operaciones
    // -> correr job), no una sola request REST como Meta. No se implementa el flujo
    // completo aquí sin credenciales reales contra las que probarlo — se documenta el
    // punto de integración y se deja el hashing (la parte reutilizable) ya resuelto.
    logger.warn(
      { customerId: env.GOOGLE_ADS_CUSTOMER_ID, count: hashedEmails.length },
      "Adaptador de Google Ads: flujo OfflineUserDataJobService no implementado — pendiente de credenciales reales",
    );
    throw new Error(
      "El adaptador de Google Ads Customer Match está documentado pero no implementado — requiere completar el flujo OAuth2 + OfflineUserDataJobService con credenciales reales antes de poder probarlo.",
    );
  },
};
