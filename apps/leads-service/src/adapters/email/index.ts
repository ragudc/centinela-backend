import { env } from "../../env.js";
import type { EmailAdapter } from "./types.js";
import { noopEmailAdapter } from "./noopAdapter.js";
import { resendEmailAdapter } from "./resendAdapter.js";

export function getEmailAdapter(): EmailAdapter {
  switch (env.EMAIL_PROVIDER) {
    case "resend":
      return resendEmailAdapter;
    case "sendgrid":
    case "postmark":
      throw new Error(
        `EMAIL_PROVIDER=${env.EMAIL_PROVIDER} está documentado pero aún no implementado — implementa el adaptador en src/adapters/email/ o cambia a "resend"/"none".`,
      );
    case "none":
    default:
      return noopEmailAdapter;
  }
}

export type { EmailAdapter };
