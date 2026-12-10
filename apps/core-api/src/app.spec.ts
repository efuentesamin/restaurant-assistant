import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from './app';

describe('Core API', () => {
    it('returns the service health status', async () => {
        const response = await request(createApp()).get('/health');

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            status: 'ok',
            service: 'core-api',
        });
    });

    it('does not expose the Express framework header', async () => {
        const response = await request(createApp()).get('/health');

        expect(response.headers['x-powered-by']).toBeUndefined();
    });
});
