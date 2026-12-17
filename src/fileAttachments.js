import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { containsCredentialLikeText, isCredentialFileName } from "./attachmentSafety.js";

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_FILE_TEXT_LENGTH = 32_000;
const MAX_PDF_PAGES = 25;

const textExtensions = new Set([
  "txt", "md", "markdown", "csv", "tsv", "json", "xml", "html", "htm", "css",
  "js", "jsx", "mjs", "cjs", "ts", "tsx", "py", "ipynb", "java", "c", "h",
  "cc", "cpp", "hpp", "cs", "go", "rs", "php", "rb", "swift", "kt", "kts",
  "sql", "sh", "bash", "ps1", "yml", "yaml", "toml", "ini", "log", "r",
  "scala", "lua", "dart", "vue", "svelte", "graphql", "proto", "pl", "pm",
  "ex", "exs", "erl", "hrl", "hs", "lhs", "clj", "cljs", "cljc", "groovy",
  "gradle", "tf", "hcl",
]);
function safeFileName(name) {
  return String(name || "attachment").split(/[\\/]/).pop().replace(/[\u0000-\u001f]/g, "").slice(0, 200);
}

function checkSensitiveText(text) {
  if (containsCredentialLikeText(text)) {
    throw new Error("This file appears to contain a credential. Remove or redact it locally before attaching the file.");
  }
}

function boundedResult(text) {
  const normalized = text.replace(/\u0000/g, "").trim();
  if (!normalized) throw new Error("No readable text was found in that file.");
  checkSensitiveText(normalized);
  return {
    kind: "text",
    text: normalized.slice(0, MAX_FILE_TEXT_LENGTH),
    truncated: normalized.length > MAX_FILE_TEXT_LENGTH,
  };
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Could not read the selected image."));
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

async function extractPdfText(file) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const pageCount = Math.min(document.numPages, MAX_PDF_PAGES);
    const pageTexts = [];
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pageTexts.push(content.items.map((item) => "str" in item ? item.str : "").join(" "));
      if (pageTexts.join("\n").length > MAX_FILE_TEXT_LENGTH) break;
    }
    const result = boundedResult(pageTexts.join("\n"));
    result.truncated = result.truncated || document.numPages > pageCount;
    return result;
  } finally {
    await document.destroy();
  }
}

export async function readAttachment(file) {
  const name = safeFileName(file?.name);
  const extension = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  if (!file || !name || !file.size) throw new Error("Choose a non-empty file to attach.");
  if (file.size > MAX_FILE_BYTES) throw new Error("Files must be 8 MB or smaller.");
  if (isCredentialFileName(name)) {
    throw new Error("Environment files cannot be attached.");
  }

  if (extension === "pdf" || file.type === "application/pdf") {
    const extracted = await extractPdfText(file);
    return { ...extracted, name, type: "application/pdf" };
  }

  if (/^image\/(?:png|jpeg|webp|gif)$/i.test(file.type)) {
    if (file.size > MAX_IMAGE_BYTES) throw new Error("Images must be 2 MB or smaller.");
    return { kind: "image", name, type: file.type, dataUrl: await readAsDataUrl(file) };
  }

  if (!textExtensions.has(extension) && !file.type.startsWith("text/") && file.type !== "application/json") {
    throw new Error("Supported files: text, PDF, source code, and common image formats.");
  }
  const extracted = boundedResult(await file.text());
  return { ...extracted, name, type: file.type || "text/plain" };
}
