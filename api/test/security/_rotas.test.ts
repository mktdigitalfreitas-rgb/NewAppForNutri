import { afterAll, beforeAll, it } from 'vitest';
import { criarApp, type Harness } from '/home/user/api/test/apoio.js';
let h: Harness;
beforeAll(async () => { h = await criarApp(); });
afterAll(async () => { await h.close(); });
it('imprime', () => { console.log(h.app.printRoutes({ commonPrefix: false })); });
