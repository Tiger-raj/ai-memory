# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default tseslint.config({
  extends: [
    // Remove ...tseslint.configs.recommended and replace with this
    ...tseslint.configs.recommendedTypeChecked,
    // Alternatively, use this for stricter rules
    ...tseslint.configs.strictTypeChecked,
    // Optionally, add this for stylistic rules
    ...tseslint.configs.stylisticTypeChecked,
  ],
  languageOptions: {
    // other options...
    parserOptions: {
      project: ['./tsconfig.node.json', './tsconfig.app.json'],
      tsconfigRootDir: import.meta.dirname,
    },
  },
})
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default tseslint.config({
  plugins: {
    // Add the react-x and react-dom plugins
    'react-x': reactX,
    'react-dom': reactDom,
  },
  rules: {
    // other rules...
    // Enable its recommended typescript rules
    ...reactX.configs['recommended-typescript'].rules,
    ...reactDom.configs.recommended.rules,
  },
})
```

## Voice questions

Open **Ask AI**, select English or Hindi, choose **Dictate**, and grant microphone access.
Choose **Stop recording** or wait for the 60-second limit. Dictation appends to your
draft. Review the text in the 500-character question field before choosing **Send Query**.
Closing the dialog discards the recording. The same controls work in collections.

- Use HTTPS or localhost in a modern browser with MediaRecorder, WebAssembly SIMD
  and DecompressionStream. Audio is processed locally and never posted to the API.
- On a clean checkout, `npm run dev` and `npm run build` fetch about 65 MiB from
  the pinned TinyASR GitHub revision and verify SHA-256 checksums. Subsequent runs
  reuse verified files. Deploy the entire Vite output including `dist/tinyasr/`.
- After recording, the worker downloads only the chosen language and shared runtime
  files from your site. Cache Storage holds these assets, never audio or transcripts.
  If storage is blocked or evicted the browser can download them again.
- When upgrading TinyASR, update the revision and checksums in
  `scripts/prepare-voice.mjs`, the worker cache version, and the notices in
  `public/tinyasr/`. Check the ABI against the upstream web example.

To smoke-test caching, record once per language, then block requests to
`*/tinyasr/*` in browser developer tools and repeat. Confirm the transcript remains
editable and only the edited text and optional collection ID are sent to the query API.
Also check denied microphone permission leaves typed queries usable.
