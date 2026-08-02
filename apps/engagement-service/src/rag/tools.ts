import type Anthropic from "@anthropic-ai/sdk";

export const recommendProductTool: Anthropic.Tool = {
  name: "recommend_product",
  description:
    "Recomienda un producto específico del catálogo cuando responde a una necesidad clínica planteada por el comprador. Usa solo un SKU que aparezca literalmente en el CONTEXTO.",
  input_schema: {
    type: "object",
    properties: {
      sku: { type: "string", description: "SKU exacto del producto, tal como aparece en el contexto." },
      reason: { type: "string", description: "Razón breve de por qué este producto resuelve la necesidad del comprador." },
    },
    required: ["sku", "reason"],
  },
};

export const escalateToHumanTool: Anthropic.Tool = {
  name: "escalate_to_human",
  description:
    "Escala la conversación a un asesor humano cuando el comprador lo pide explícitamente, o cuando la consulta no se puede resolver con el contexto disponible.",
  input_schema: {
    type: "object",
    properties: {
      reason: { type: "string", description: "Motivo de la escalación." },
    },
    required: ["reason"],
  },
};

export const chatTools: Anthropic.Tool[] = [recommendProductTool, escalateToHumanTool];
