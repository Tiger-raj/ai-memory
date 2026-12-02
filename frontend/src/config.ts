const configuredUrl = import.meta.env.VITE_BACKEND_URL?.trim();
const defaultUrl = import.meta.env.DEV
  ? "http://localhost:5000"
  : "https://ai-memory-p4rf.onrender.com";

export const BACKEND_URL = (configuredUrl || defaultUrl).replace(/\/+$/, "");
