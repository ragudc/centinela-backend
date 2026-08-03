import { env } from "../../env.js";
import type { MessagingAdapter } from "./types.js";
import { noopMessagingAdapter } from "./noopAdapter.js";
import { twilioAdapter } from "./twilioAdapter.js";
import { metaWhatsappCloudAdapter } from "./metaWhatsappCloudAdapter.js";

export function getMessagingAdapter(): MessagingAdapter {
  switch (env.MESSAGING_PROVIDER) {
    case "twilio":
      return twilioAdapter;
    case "meta_whatsapp_cloud":
      return metaWhatsappCloudAdapter;
    case "none":
    default:
      return noopMessagingAdapter;
  }
}

export type { MessagingAdapter };
