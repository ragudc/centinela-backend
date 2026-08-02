import type { Conversation, EscalationTicket, Message } from "../../prisma/generated/client/index.js";
import { prisma } from "../prisma.js";

export const resolvers = {
  Query: {
    conversations: () => prisma.conversation.findMany({ orderBy: { updatedAt: "desc" } }),
    conversation: (_: unknown, args: { id: string }) =>
      prisma.conversation.findUnique({ where: { id: args.id } }),
    escalationTickets: (_: unknown, args: { status?: "OPEN" | "ACKNOWLEDGED" | "RESOLVED" }) =>
      prisma.escalationTicket.findMany({
        where: args.status ? { status: args.status } : undefined,
        orderBy: { createdAt: "desc" },
      }),
    escalationTicket: (_: unknown, args: { id: string }) =>
      prisma.escalationTicket.findUnique({ where: { id: args.id } }),
  },
  Mutation: {
    startConversation: (
      _: unknown,
      args: { customerName?: string; customerEmail?: string; channel?: string },
    ) =>
      prisma.conversation.create({
        data: {
          customerName: args.customerName,
          customerEmail: args.customerEmail,
          channel: args.channel ?? "web",
        },
      }),
    resolveEscalationTicket: async (_: unknown, args: { id: string }) => {
      const ticket = await prisma.escalationTicket.update({
        where: { id: args.id },
        data: { status: "RESOLVED", resolvedAt: new Date() },
      });
      await prisma.conversation.update({
        where: { id: ticket.conversationId },
        data: { status: "RESOLVED" },
      });
      return ticket;
    },
  },
  Conversation: {
    messages: (conversation: Conversation) =>
      prisma.message.findMany({ where: { conversationId: conversation.id }, orderBy: { createdAt: "asc" } }),
    createdAt: (conversation: Conversation) => conversation.createdAt.toISOString(),
    updatedAt: (conversation: Conversation) => conversation.updatedAt.toISOString(),
  },
  Message: {
    createdAt: (message: Message) => message.createdAt.toISOString(),
  },
  EscalationTicket: {
    conversation: (ticket: EscalationTicket) =>
      prisma.conversation.findUnique({ where: { id: ticket.conversationId } }),
    createdAt: (ticket: EscalationTicket) => ticket.createdAt.toISOString(),
    resolvedAt: (ticket: EscalationTicket) => ticket.resolvedAt?.toISOString() ?? null,
  },
};
