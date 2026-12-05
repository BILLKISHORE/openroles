// A scripted OpenAI-compatible router for the end-to-end tests. It answers
// POST /v1/chat/completions with the SSE shape runtime/llm.js parses, and keeps every
// request it received, so tests can assert what reached the "model".
//
// Usage: node tests/e2e/mock-router.mjs [--port 8787]
//   GET    /__requests   every request so far: origin, whether Authorization was sent, body
//   DELETE /__requests   forget them

import { createServer } from "node:http";

import { scriptedReply } from "./scripted-agents.mjs";

const PORT = Number(process.argv[process.argv.indexOf("--port") + 1]) || 8787;
const MODEL = "scripted-router-1";
const received = [];

function cors(request) {
  return {
    "Access-Control-Allow-Origin": request.headers.origin ?? "*",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization",
    Vary: "Origin",
  };
}

function chunk(delta, finishReason = null) {
  return { id: "chatcmpl-scripted", object: "chat.completion.chunk", created: 0, model: MODEL, choices: [{ index: 0, delta, finish_reason: finishReason }] };
}

function sse(reply) {
  const chunks = [chunk({ role: "assistant" })];
  if (reply.calls) {
    reply.calls.forEach((toolCall, index) => {
      const args = JSON.stringify(toolCall.args);
      const middle = Math.ceil(args.length / 2);
      chunks.push(chunk({ tool_calls: [{ index, id: `call_${index}_${Date.now()}`, type: "function", function: { name: toolCall.name, arguments: "" } }] }));
      // Two pieces per call, as a real stream sends arguments in parts.
      chunks.push(chunk({ tool_calls: [{ index, function: { arguments: args.slice(0, middle) } }] }));
      chunks.push(chunk({ tool_calls: [{ index, function: { arguments: args.slice(middle) } }] }));
    });
    chunks.push(chunk({}, "tool_calls"));
  } else {
    const text = reply.text ?? "";
    const middle = Math.ceil(text.length / 2);
    chunks.push(chunk({ content: text.slice(0, middle) }), chunk({ content: text.slice(middle) }), chunk({}, "stop"));
  }
  chunks.push({ id: "chatcmpl-scripted", object: "chat.completion.chunk", created: 0, model: MODEL, choices: [], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
  return `${chunks.map((item) => `data: ${JSON.stringify(item)}\n\n`).join("")}data: [DONE]\n\n`;
}

async function readBody(request) {
  const parts = [];
  for await (const part of request) parts.push(part);
  return Buffer.concat(parts).toString("utf8");
}

const server = createServer(async (request, response) => {
  const headers = cors(request);
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (request.method === "OPTIONS") {
    response.writeHead(204, headers).end();
    return;
  }
  if (url.pathname === "/__requests") {
    if (request.method === "DELETE") received.length = 0;
    response.writeHead(200, { ...headers, "Content-Type": "application/json" }).end(JSON.stringify(received));
    return;
  }
  if (request.method === "GET" && url.pathname.endsWith("/v1/models")) {
    response.writeHead(200, { ...headers, "Content-Type": "application/json" }).end(JSON.stringify({ object: "list", data: [{ id: "alibaba/qwen3.8-flash", object: "model" }] }));
    return;
  }
  // /v1 is the site's paid router. /byok/v1 stands in for a visitor's own provider.
  if (request.method === "POST" && url.pathname.endsWith("/v1/chat/completions")) {
    const text = await readBody(request);
    const body = JSON.parse(text);
    const reply = scriptedReply(body);
    received.push({ origin: request.headers.origin ?? null, path: url.pathname, hasAuthorization: "authorization" in request.headers, authorization: request.headers.authorization ?? null, agent: reply.agent, body });
    response.writeHead(200, { ...headers, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" }).end(sse(reply));
    return;
  }
  response.writeHead(404, { ...headers, "Content-Type": "text/plain" }).end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Scripted router on http://127.0.0.1:${PORT}/v1`);
});
