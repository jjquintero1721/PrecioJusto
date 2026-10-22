/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Plantilla de URL del proveedor de teselas (ADR-0007). */
  readonly VITE_TILE_URL?: string;
  readonly VITE_TILE_ATTRIBUTION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
