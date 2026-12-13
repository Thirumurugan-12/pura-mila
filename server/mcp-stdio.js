#!/usr/bin/env node
// Pura Mila? MCP server over stdio, for desktop MCP clients (Claude Desktop, Claude Code, Cursor).
//   npm run mcp
// Uses the same rules file and report store as the web app (DATA_DIR, default server/store).
// Logs go to stderr: stdout carries the MCP protocol.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadEntitlements } from './index.js';
import { createStore } from './store.js';
import { seedDemo } from './seed.js';
import { createServices } from './services.js';
import { createMcpServer } from './mcp.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ent = loadEntitlements();
const store = createStore(process.env.DATA_DIR || path.join(__dirname, 'store'));
seedDemo(store, ent);
const svc = createServices({ ent, store, env: process.env });
// A local stdio client is the machine's own user, so the board is available.
const server = createMcpServer(svc, { allow: { board: true, save: true } });
await server.connect(new StdioServerTransport());
console.error(`[mcp] Pura Mila? MCP server on stdio. Rules ${ent.version || '?'} for ${Object.keys(ent.states).join(', ')}.`);
