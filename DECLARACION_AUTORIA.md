# Declaración de Autoría y Aceptación de Términos de Uso

**Proyecto:** Centinela Dental — Backend (`centinela-backend`)
**Autor:** Roberto Agudelo
**Correo:** robertoagudeloc@gmail.com
**Fecha:** 2026-08-03

## 1. Declaración de autoría

Yo, Roberto Agudelo, declaro que soy el autor y responsable del desarrollo del presente
proyecto de software, **Centinela Dental — Backend**, un monorepo de microservicios GraphQL
federados (`gateway`, `catalog-service`, `engagement-service`, `leads-service`) para una tienda
B2B y un asistente de atención al cliente de un distribuidor dental ficticio.

El desarrollo se realizó bajo mi dirección, con **asistencia de herramientas de inteligencia
artificial** — específicamente **Claude Code** (Anthropic, modelo Claude Sonnet 5) — utilizada
como asistente de programación (pair programming) durante el diseño de la arquitectura, la
implementación del código, la depuración de errores, la investigación técnica y la generación de
documentación.

El uso de esta herramienta no exime mi responsabilidad como autor: todas las decisiones de
arquitectura, los requisitos funcionales, las correcciones aplicadas y el resultado final fueron
definidos, revisados y validados por mí. El código generado con asistencia de IA fue leído,
comprendido y aprobado antes de su incorporación al proyecto.

## 2. Herramientas de IA utilizadas

| Herramienta | Proveedor | Uso |
|---|---|---|
| Claude Code (Claude Sonnet 5) | Anthropic | Diseño, implementación, depuración, investigación y documentación del backend |
| Groq API (`openai/gpt-oss-120b`) | Groq | Motor de inferencia LLM en tiempo de ejecución del asistente de chat (`engagement-service`), bajo su capa gratuita |

## 3. Aceptación de términos de uso

Declaro haber leído y aceptado los términos de uso de los servicios y dependencias de terceros
integrados en este proyecto, incluyendo, entre otros:

- **Términos de Servicio de Anthropic** (uso de Claude Code y, opcionalmente, de la API de Claude
  vía proxy).
- **Términos de Servicio de Groq** (uso de la API gratuita de inferencia LLM).
- Las licencias de código abierto de las dependencias declaradas en los archivos `package.json`
  de cada servicio del monorepo (Apollo Server, Apollo Federation, Prisma, Fastify, Zod, entre
  otras).

Todo el contenido de catálogo, políticas y datos de dominio incluidos en este repositorio
(productos, precios, políticas de devolución, etc.) es **original y ficticio**, creado para fines
de este proyecto — no fue extraído ni copiado de sitios reales de terceros.

## 4. Alcance y limitaciones

Este es un proyecto de desarrollo/demostración. No representa una empresa real ni constituye
software listo para producción sin las revisiones de seguridad, cumplimiento y escalabilidad
descritas en `docs/architecture/next-phase.md`. Algunas funcionalidades (por ejemplo, el asistente
de chat) pueden operar en modo simulado (`ANTHROPIC_MOCK`) o mediante niveles gratuitos de
proveedores de IA (Groq) durante el desarrollo, según se documenta en el propio repositorio.

## 5. Firma

**Nombre:** Roberto Agudelo
**Fecha:** 2026-08-03
**Firma:** ___________________________
