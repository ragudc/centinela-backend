import { env } from "../../env.js";
import type { AudienceSyncAdapter } from "./types.js";
import { noopAdsAdapter } from "./noopAdapter.js";
import { metaAdsAdapter } from "./metaAdsAdapter.js";
import { googleAdsAdapter } from "./googleAdsAdapter.js";

export function getAdsAdapter(platform: "meta_ads" | "google_ads"): AudienceSyncAdapter {
  if (platform === "meta_ads" && env.META_ADS_AD_ACCOUNT_ID && env.META_ADS_ACCESS_TOKEN) {
    return metaAdsAdapter;
  }
  if (
    platform === "google_ads" &&
    env.GOOGLE_ADS_CUSTOMER_ID &&
    env.GOOGLE_ADS_DEVELOPER_TOKEN &&
    env.GOOGLE_ADS_REFRESH_TOKEN
  ) {
    return googleAdsAdapter;
  }
  return noopAdsAdapter;
}

export type { AudienceSyncAdapter };
