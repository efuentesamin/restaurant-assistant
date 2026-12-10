import express, { type Express } from 'express';

export function createApp(): Express {
    const app = express();

    app.disable('x-powered-by');
    app.use(express.json());

    app.get('/', (req, res) => {
        res.send({ message: 'Hello API' });
    });

    app.get('/health', (_req, res) => {
        res.status(200).json({
            status: 'ok',
            service: 'core-api',
        });
    });

    return app;
}
