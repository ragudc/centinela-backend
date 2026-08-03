import type {
  FastifyBaseLogger,
  FastifyInstance,
  RawReplyDefaultExpression,
  RawRequestDefaultExpression,
  RawServerDefault,
} from "fastify";
import { prisma } from "../prisma.js";
import { runChatTurn } from "../rag/chatTurn.js";

interface ChatStreamBody {
  conversationId?: string;
  message: string;
  customerName?: string;
  customerEmail?: string;
}

function sseWrite(raw: NodeJS.WritableStream, event: string, data: unknown) {
  raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

// Generic over Logger so this accepts a Fastify instance built with a concrete
// loggerInstance (e.g. Fastify({ loggerInstance: pinoLogger })) — the handler only
// uses request.log.error/reply.hijack, which every FastifyBaseLogger-compatible
// instance provides, but the concrete instance type isn't structurally assignable
// to the plain (FastifyBaseLogger-defaulted) FastifyInstance due to contravariance
// in route registration methods.
export function registerChatStreamRoute<Logger extends FastifyBaseLogger>(
  fastify: FastifyInstance<
    RawServerDefault,
    RawRequestDefaultExpression<RawServerDefault>,
    RawReplyDefaultExpression<RawServerDefault>,
    Logger
  >,
) {
  fastify.post<{ Body: ChatStreamBody }>("/chat/stream", async (request, reply) => {
    const { message, customerName, customerEmail } = request.body;
    let conversationId = request.body.conversationId;

    reply.hijack();
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    if (!conversationId) {
      const conversation = await prisma.conversation.create({
        data: { customerName, customerEmail, channel: "web" },
      });
      conversationId = conversation.id;
    }
    sseWrite(reply.raw, "conversation", { conversationId });

    try {
      const assistantMessage = await runChatTurn(conversationId, message, {
        onDelta: (text) => sseWrite(reply.raw, "delta", { text }),
        onRecommendation: (recommendation) => sseWrite(reply.raw, "recommendation", recommendation),
        onEscalation: (reason) => sseWrite(reply.raw, "escalation", { reason }),
      });
      sseWrite(reply.raw, "done", { messageId: assistantMessage.id });
    } catch (error) {
      request.log.error(error);
      sseWrite(reply.raw, "error", { message: "No se pudo generar una respuesta. Intenta de nuevo." });
    }

    reply.raw.end();
  });
}
