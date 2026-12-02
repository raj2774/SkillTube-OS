// Server-side copy of the product name. Students edit src/config/brand.ts.
import { brand } from '../../src/config/brand.ts';

export const APP_NAME = brand.name;
// Older backups still import. The current name is always accepted too.
export const APP_NAMES = Array.from(new Set([brand.name, 'YouTube OS', 'Video OS', 'Channel OS']));
