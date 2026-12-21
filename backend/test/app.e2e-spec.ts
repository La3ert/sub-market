import {
  closeE2eContext,
  createE2eContext,
  E2eContext,
} from './helpers/e2e-app.helper.js';

describe('AppController (e2e)', () => {
  let ctx: E2eContext;

  beforeAll(async () => {
    ctx = await createE2eContext();
  });

  it('/ (GET)', () => {
    return ctx.api.get('/').expect(200).expect('Hello World!');
  });

  afterAll(() => closeE2eContext(ctx));
});
