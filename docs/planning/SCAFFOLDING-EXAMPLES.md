# Scaffolding — ejemplos de la conversación

Baseline confirmado: Nx 24.1.0, Bun 1.4.2, Node 24.16.0, TypeScript 6.0.3, Vitest 5.1.2. Los ejemplos backend corresponden al enfoque probado; frontend pendiente de confirmación.

```json
{"workspaces":["apps/*","libs/*","libs/*/*"],"packageManager":"bun@1.4.2"}
```

```ts
// apps/core-api/src/app.ts
import express, { type Express } from 'express';
export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'core-api' });
  });
  return app;
}
```

```ts
// apps/core-api/src/main.ts
import { createApp } from './app';
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
createApp().listen(port, host, () => {
  console.info(`Core API listening on http://${host}:${port}`);
  console.info(`Runtime: ${process.versions.bun ? 'Bun' : 'Node.js'}`);
});
```

```ts
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
describe('Core API', () => {
  it('returns the service health status', async () => {
    const response = await request(createApp()).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', service: 'core-api' });
  });
  it('executes tests using Bun', () => {
    expect(process.versions.bun).toBeDefined();
  });
  it('does not expose the Express framework header', async () => {
    const response = await request(createApp()).get('/health');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
```

```json
{"scripts":{"dev":"bun --watch src/main.ts","start":"bun src/main.ts","test":"bun --bun vitest run","typecheck":"tsc --noEmit -p tsconfig.app.json"}}
```

```ts
// vite.config.ts (restaurant-portal; admin usa 4201)
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: 4200, strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true } } },
  build: { outDir: 'dist', emptyOutDir: true },
  test: { environment: 'jsdom', include: ['src/**/*.spec.{ts,tsx}'], clearMocks: true },
});
```

```tsx
export function App() {
  return <main><h1>Restaurant Portal</h1><p>Restaurant management platform.</p></main>;
}
```

```bash
bunx nx show projects
bunx nx run-many -t test --skip-nx-cache
bunx nx run-many -t typecheck --skip-nx-cache
bunx nx run-many -t build --skip-nx-cache
bun run lint
bun run format:check
```

No copiar sobre configuración ya funcional. Los snippets no constituyen un workspace completo. La integración de boundaries con Oxlint requiere prueba de imports válidos e inválidos.
