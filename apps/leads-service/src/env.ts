import { loadEnv } from "@centinela/config";
import { z } from "zod";

const schema = z.object({
  LEADS_DATABASE_URL: z.string().url(),
  LEADS_SERVICE_PORT: z.coerce.number().default(4003),

  // --- Adaptador de email (elige UN proveedor) ---
  EMAIL_PROVIDER: z.enum(["resend", "sendgrid", "postmark", "none"]).default("none"),
  EMAIL_API_KEY: z.string().optional(),
  // .env ships this blank ("") until a real address is configured — preprocess "" to
  // undefined so an unconfigured adapter doesn't fail email validation at boot.
  EMAIL_FROM_ADDRESS: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().email().optional(),
  ),

  // --- Adaptador de SMS/WhatsApp ---
  MESSAGING_PROVIDER: z.enum(["twilio", "meta_whatsapp_cloud", "none"]).default("none"),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_WHATSAPP_FROM: z.string().optional(),
  META_WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  META_WHATSAPP_ACCESS_TOKEN: z.string().optional(),

  // --- Adaptador de audiencias de ads ---
  META_ADS_AD_ACCOUNT_ID: z.string().optional(),
  META_ADS_ACCESS_TOKEN: z.string().optional(),
  GOOGLE_ADS_CUSTOMER_ID: z.string().optional(),
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().optional(),
  GOOGLE_ADS_REFRESH_TOKEN: z.string().optional(),

  CORS_ORIGIN: z.string().default("http://localhost:3000"),
});

export const env = loadEnv(schema);
