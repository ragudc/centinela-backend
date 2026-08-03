import type { Lead } from "../../prisma/generated/client/index.js";
import { prisma } from "../prisma.js";

type ConsentChannel = "email" | "sms" | "whatsapp";

const CONSENT_FIELD: Record<ConsentChannel, { flag: keyof Lead; at: keyof Lead }> = {
  email: { flag: "consentEmail", at: "consentEmailAt" },
  sms: { flag: "consentSms", at: "consentSmsAt" },
  whatsapp: { flag: "consentWhatsapp", at: "consentWhatsappAt" },
};

function isConsentChannel(value: string): value is ConsentChannel {
  return value === "email" || value === "sms" || value === "whatsapp";
}

export const resolvers = {
  Query: {
    leads: (_: unknown, args: { status?: string; source?: string; search?: string }) =>
      prisma.lead.findMany({
        where: {
          status: args.status ? (args.status as never) : undefined,
          source: args.source ? (args.source as never) : undefined,
          OR: args.search
            ? [
                { fullName: { contains: args.search, mode: "insensitive" } },
                { email: { contains: args.search, mode: "insensitive" } },
                { company: { contains: args.search, mode: "insensitive" } },
              ]
            : undefined,
        },
        orderBy: { createdAt: "desc" },
      }),
    lead: (_: unknown, args: { id: string }) => prisma.lead.findUnique({ where: { id: args.id } }),
  },
  Mutation: {
    createLead: (
      _: unknown,
      args: {
        input: {
          fullName: string;
          email?: string;
          phone?: string;
          company?: string;
          source: string;
          notes?: string;
          consentEmail: boolean;
          consentSms: boolean;
          consentWhatsapp: boolean;
          consentSource: string;
          consentTextVersion: string;
        };
      },
    ) => {
      const now = new Date();
      const { input } = args;
      return prisma.lead.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          company: input.company,
          source: input.source as never,
          notes: input.notes,
          consentEmail: input.consentEmail,
          consentEmailAt: input.consentEmail ? now : null,
          consentSms: input.consentSms,
          consentSmsAt: input.consentSms ? now : null,
          consentWhatsapp: input.consentWhatsapp,
          consentWhatsappAt: input.consentWhatsapp ? now : null,
          consentSource: input.consentSource,
          consentTextVersion: input.consentTextVersion,
        },
      });
    },
    updateLeadStatus: (_: unknown, args: { id: string; status: string }) =>
      prisma.lead.update({ where: { id: args.id }, data: { status: args.status as never } }),
    updateLeadConsent: (
      _: unknown,
      args: {
        input: { leadId: string; consentEmail?: boolean; consentSms?: boolean; consentWhatsapp?: boolean };
      },
    ) => {
      const { input } = args;
      const now = new Date();
      const data: Record<string, unknown> = {};

      if (input.consentEmail !== undefined) {
        data.consentEmail = input.consentEmail;
        if (input.consentEmail) data.consentEmailAt = now;
      }
      if (input.consentSms !== undefined) {
        data.consentSms = input.consentSms;
        if (input.consentSms) data.consentSmsAt = now;
      }
      if (input.consentWhatsapp !== undefined) {
        data.consentWhatsapp = input.consentWhatsapp;
        if (input.consentWhatsapp) data.consentWhatsappAt = now;
      }

      return prisma.lead.update({ where: { id: input.leadId }, data });
    },
    revokeLeadConsent: (_: unknown, args: { leadId: string; channel: string }) => {
      if (!isConsentChannel(args.channel)) {
        throw new Error(`Canal de consentimiento desconocido: ${args.channel}`);
      }
      const { flag } = CONSENT_FIELD[args.channel];
      // El timestamp de otorgamiento (consent<Canal>At) se conserva para trazabilidad
      // histórica — solo se apaga el booleano.
      return prisma.lead.update({ where: { id: args.leadId }, data: { [flag]: false } });
    },
  },
  Lead: {
    createdAt: (lead: Lead) => lead.createdAt.toISOString(),
    updatedAt: (lead: Lead) => lead.updatedAt.toISOString(),
    consentEmailAt: (lead: Lead) => lead.consentEmailAt?.toISOString() ?? null,
    consentSmsAt: (lead: Lead) => lead.consentSmsAt?.toISOString() ?? null,
    consentWhatsappAt: (lead: Lead) => lead.consentWhatsappAt?.toISOString() ?? null,
  },
};
