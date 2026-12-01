import 'dotenv/config';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import connect from './config/db.js';
import { scopedTools, searchInput } from './tools/learning.ts';

async function main() {
  const rawIssuer = process.env.AUTH0_ISSUER_BASE_URL;
  const audience = process.env.AUTH0_AUDIENCE;
  const token = process.env.MCP_AUTH0_ACCESS_TOKEN;
  const courseId = z.string().regex(/^[a-f0-9]{24}$/i).parse(process.env.MCP_COURSE_ID);
  if (!rawIssuer || !audience || !token || !process.env.MONGO_URI) throw new Error('MCP configuration is incomplete.');
  const issuer = new URL(rawIssuer.endsWith('/') ? rawIssuer : `${rawIssuer}/`);
  if (issuer.protocol !== 'https:') throw new Error('Auth0 issuer must use HTTPS.');
  const jwks = createRemoteJWKSet(new URL('.well-known/jwks.json', issuer));
  const identity = async () => {
    const { payload } = await jwtVerify(token, jwks, { issuer: issuer.href, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'sub'] });
    return { owner: payload.sub!, courseId };
  };
  const scope = await identity();
  await connect();
  const tools = scopedTools(scope);
  const server = new McpServer({ name: 'text-to-learn', version: '1.0.0' });
  let requests = 0;
  let running = false;
  const invoke = async (run: () => Promise<unknown>) => {
    if (running || requests >= 60) return { isError: true, content: [{ type: 'text' as const, text: 'MCP execution limit reached.' }] };
    running = true;
    requests++;
    try {
      await identity();
      const data = await run();
      return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
    } catch {
      return { isError: true, content: [{ type: 'text' as const, text: 'The tool could not read the requested resource.' }] };
    } finally {
      running = false;
    }
  };
  const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
  server.registerTool('search_documents', { inputSchema: searchInput.shape, annotations: readOnly }, (input) => invoke(() => tools.search.invoke(input)));
  const lessonInput = { lessonId: z.string().regex(/^[a-f0-9]{24}$/i) };
  server.registerTool('lesson_context', { inputSchema: lessonInput, annotations: readOnly }, (input) => invoke(() => tools.lesson.invoke(input)));
  server.registerTool('course_info', { inputSchema: {}, annotations: readOnly }, () => invoke(() => tools.course.invoke({})));
  server.registerTool('learner_progress', { inputSchema: {}, annotations: readOnly }, () => invoke(() => tools.progress.invoke({})));
  server.registerTool('next_lesson', { inputSchema: {}, annotations: readOnly }, () => invoke(() => tools.next.invoke({})));
  await server.connect(new StdioServerTransport());
}

main().catch(() => {
  console.error('[MCP] Startup failed. Verify database, access token, and course configuration.');
  process.exit(1);
});
