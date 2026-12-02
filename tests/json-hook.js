// node --import ./tests/json-hook.js ...: registers json-loader.js.
import { register } from 'node:module';

register('./json-loader.js', import.meta.url);
