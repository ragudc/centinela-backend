import { createHash } from "node:crypto";
import { createLogger } from "@centinela/config";
import { env } from "../../env.js";
import type { AudienceSyncAdapter } from "./types.js";

const logger = createLogger("leads-service:ads-meta");

function hashForMetaCustomAudience(email: string): string {
  // Meta exige que la PII viaje hasheada (SHA-256), nunca en texto plano. Normalización
  // según la spec de Meta: lowercase + trim antes de hashear.
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export const metaAdsAdapter: AudienceSyncAdapter = {
  async syncAudience(input) {
    if (!env.META_ADS_AD_ACCOUNT_ID || !env.META_ADS_ACCESS_TOKEN) {
      throw new Error(
        "El adaptador de Meta Ads requiere META_ADS_AD_ACCOUNT_ID y META_ADS_ACCESS_TOKEN (token de un System User con permiso ads_management) en .env",
      );
    }

    const hashedEmails = input.leads
      .map((lead) => lead.email)
      .filter((email): email is string => Boolean(email))
      .map(hashForMetaCustomAudience);

    const response = await fetch(
      `https://graph.facebook.com/v20.0/act_${env.META_ADS_AD_ACCOUNT_ID}/customaudiences`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.META_ADS_ACCESS_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: input.audienceName,
          subtype: "CUSTOM",
          customer_file_source: "USER_PROVIDED_ONLY",
          payload: { schema: ["EMAIL_SHA256"], data: hashedEmails.map((hash) => [hash]) },
        }),
      },
    );

    if (!response.ok) {
      const body = await response.text();
      logger.error({ status: response.status }, "Meta Custom Audiences request failed");
      throw new Error(`Meta Ads respondió ${response.status}: ${body}`);
    }

    const json = (await response.json()) as { id: string };
    logger.info({ externalAudienceId: json.id }, "Audiencia sincronizada en Meta Ads");
    return { externalAudienceId: json.id };
  },
};
