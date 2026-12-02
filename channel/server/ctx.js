// Who the current request belongs to. Every signed-in request runs inside run(user, fn), so storage, jobs and
// keys can find their owner without passing the user through every function.
// user: { id, email, prefix } where prefix is the folder in Cloud storage that holds that person's work.
import { AsyncLocalStorage } from 'node:async_hooks';

const als = new AsyncLocalStorage();

const run = (user, fn) => als.run(user || null, fn);
const user = () => als.getStore() || null;

export { run, user };
