import { setupServer } from 'msw/node';

// Los handlers se registran por test con `server.use(...)`.
export const server = setupServer();
