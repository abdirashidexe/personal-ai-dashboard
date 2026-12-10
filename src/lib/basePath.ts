/**
 * Single source of truth for the Next.js basePath.
 * Imported by both next.config.ts (for the Next.js config) and by any
 * component that needs to reference public/ assets (which are not automatically
 * prefixed by Next.js and must have the basePath prepended manually).
 */
export const BASE_PATH = "/personal-ai-dashboard";
