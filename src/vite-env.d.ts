/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TTS_API_KEY?: string;
  readonly VITE_TTS_API_URL?: string;
  readonly VITE_TTS_MODEL?: string;
  readonly VITE_TTS_VOICE?: string;
  readonly VITE_STT_API_KEY?: string;
  readonly VITE_STT_API_URL?: string;
  readonly VITE_STT_MODEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
