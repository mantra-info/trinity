// Lets `node --test` import app modules: resolves "@/…", extensionless TS paths,
// stubs image imports and the "server-only" marker.
import { register } from 'node:module';
register('./hooks.mjs', import.meta.url);
