import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useMessageStore } from "../stores/messageStore";

const MonacoEditor = lazy(() => import("./MonacoEditor.jsx"));

const getFileIcon = (name) => {
  const extension = name.split(".").pop()?.toLowerCase();

  if (extension === "html") return "HTML";
  if (extension === "css") return "CSS";
  if (extension === "js" || extension === "jsx") return "JS";
  if (extension === "ts" || extension === "tsx") return "TS";
  if (extension === "json") return "JSON";
  return extension?.slice(0, 4).toUpperCase() || "FILE";
};

const monacoLanguageAliases = {
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  sh: "shell",
  bash: "shell",
  yml: "yaml",
  css: "css",
  htm: "html",
  html: "html",
  xml: "xml",
  json: "json",
  md: "markdown",
};

const getLanguage = (name) => {
  const extension = name.split(".").pop()?.toLowerCase();
  return monacoLanguageAliases[extension] || "plaintext";
};

const normalizeBundlePath = (path) => {
  const parts = [];

  path.replace(/\\/g, "/").split("/").forEach((part) => {
    if (!part || part === ".") return;
    if (part === "..") {
      parts.pop();
      return;
    }
    parts.push(part);
  });

  return parts.join("/").toLowerCase();
};

const resolveBundleFile = (reference, files) => {
  if (!reference || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) {
    return null;
  }

  let localPath = reference.split(/[?#]/, 1)[0];
  try {
    localPath = decodeURIComponent(localPath);
  } catch {
    return null;
  }

  const normalizedPath = normalizeBundlePath(localPath);
  const exactMatch = files.find(
    (file) => normalizeBundlePath(file.name) === normalizedPath,
  );
  if (exactMatch) return exactMatch;

  const basename = normalizedPath.split("/").pop();
  const basenameMatches = files.filter(
    (file) => normalizeBundlePath(file.name).split("/").pop() === basename,
  );
  return basenameMatches.length === 1 ? basenameMatches[0] : null;
};

const createPreviewDocument = (files) => {
  const htmlFile = files.find((file) => /\.html?$/i.test(file.name));
  if (!htmlFile) return "";

  const usedStyles = new Set();
  const usedScripts = new Set();
  let html = htmlFile.content.replace(
    /<link\b[^>]*>/gi,
    (linkTag) => {
      if (!/\brel\s*=\s*["'][^"']*\bstylesheet\b[^"']*["']/i.test(linkTag)) {
        return linkTag;
      }

      const href = /\bhref\s*=\s*(["'])(.*?)\1/i.exec(linkTag)?.[2];
      const cssFile = resolveBundleFile(href, files);
      if (!cssFile || !/\.css$/i.test(cssFile.name)) return linkTag;

      usedStyles.add(cssFile.name);
      return `<style>${cssFile.content.replace(/<\/style/gi, "<\\/style")}</style>`;
    },
  );

  html = html.replace(
    /<script\b([^>]*?)\bsrc\s*=\s*(["'])(.*?)\2([^>]*)>\s*<\/script\s*>/gi,
    (scriptTag, beforeSrc, _quote, reference, afterSrc) => {
      const scriptFile = resolveBundleFile(reference, files);
      if (!scriptFile || !/\.(?:mjs|cjs|js)$/i.test(scriptFile.name)) {
        return scriptTag;
      }

      usedScripts.add(scriptFile.name);
      return `<script${beforeSrc}${afterSrc}>${scriptFile.content.replace(/<\/script/gi, "<\\/script")}</script>`;
    },
  );

  const extraStyles = files
    .filter((file) => /\.css$/i.test(file.name) && !usedStyles.has(file.name))
    .map(
      (file) =>
        `<style>${file.content.replace(/<\/style/gi, "<\\/style")}</style>`,
    )
    .join("");
  const securityPolicy =
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; navigate-to 'none'\">";
  const headContent = `${securityPolicy}${extraStyles}`;

  if (/<head\b[^>]*>/i.test(html)) {
    html = html.replace(/<head\b[^>]*>/i, (headTag) => `${headTag}${headContent}`);
  } else if (/<html\b[^>]*>/i.test(html)) {
    html = html.replace(
      /<html\b[^>]*>/i,
      (htmlTag) => `${htmlTag}<head>${headContent}</head>`,
    );
  } else {
    html = `<!doctype html><head>${headContent}</head>${html}`;
  }

  if (usedScripts.size === 0) {
    const entryScript = files.find((file) =>
      /^(?:script|main|index|app)\.(?:mjs|cjs|js)$/i.test(
        file.name.split("/").pop(),
      ),
    );
    if (entryScript) {
      const type = /\.mjs$/i.test(entryScript.name) ? ' type="module"' : "";
      const inlineScript = `<script${type}>${entryScript.content.replace(/<\/script/gi, "<\\/script")}</script>`;
      html = /<\/body\s*>/i.test(html)
        ? html.replace(/<\/body\s*>/i, `${inlineScript}</body>`)
        : `${html}${inlineScript}`;
    }
  }

  return html;
};

function Artifact() {
  const artifacts = useMessageStore((state) => state.artifacts);
  const [activeFileName, setActiveFileName] = useState("");
  const [copyStatus, setCopyStatus] = useState("idle");
  const [activeTab, setActiveTab] = useState("preview");
  const [isPreviewPopupBlocked, setIsPreviewPopupBlocked] = useState(false);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [fileEdits, setFileEdits] = useState({});
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [width, setWidth] = useState(520);
  const [isResizing, setIsResizing] = useState(false);
  const previewWindowRef = useRef(null);
  const previewFrameRef = useRef(null);

  const artifact = useMemo(() => {
    return [...artifacts].reverse().find(
      (item) =>
        (typeof item?.title === "string" && item.title.trim()) ||
        (Array.isArray(item?.files) && item.files.length > 0),
    ) || null;
  }, [artifacts]);
  const files = useMemo(
    () =>
      (Array.isArray(artifact?.files) ? artifact.files : []).filter(
        (file) =>
          file &&
          typeof file.name === "string" &&
          typeof file.content === "string",
      ),
    [artifact],
  );
  const [previewFiles, setPreviewFiles] = useState(files);

  useEffect(() => {
    const clampWidthToViewport = () => {
      setWidth((currentWidth) =>
        Math.min(
          Math.max(240, Math.min(520, window.innerWidth * 0.45)),
          currentWidth,
        ),
      );
    };

    window.addEventListener("resize", clampWidthToViewport);
    return () => window.removeEventListener("resize", clampWidthToViewport);
  }, []);

  const artifactKey = String(
    artifact?.id ?? `${artifact?.title || "artifact"}:${files.map((file) => file.name).join(",")}`,
  );
  const editedFiles = useMemo(
    () =>
      files.map((file) => ({
        ...file,
        content: fileEdits[artifactKey]?.[file.name] ?? file.content,
      })),
    [artifactKey, fileEdits, files],
  );
  const activeFile =
    editedFiles.find((file) => file.name === activeFileName) || editedFiles[0];
  const previewDocument = useMemo(
    () => createPreviewDocument(previewFiles),
    [previewFiles],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setPreviewFiles(editedFiles), 350);
    return () => window.clearTimeout(timer);
  }, [editedFiles]);

  useEffect(() => {
    const previewWindow = previewWindowRef.current;
    const previewFrame = previewFrameRef.current;
    if (!previewWindow || previewWindow.closed || !previewFrame) return;

    previewWindow.document.title = `Preview - ${artifact?.title || "Generated project"}`;
    previewFrame.srcdoc = previewDocument;
  }, [artifact?.title, previewDocument]);

  const resizeTo = (clientX) => {
    const maxWidth = Math.min(520, window.innerWidth * 0.45);
    setWidth(Math.min(maxWidth, Math.max(240, window.innerWidth - clientX)));
  };

  const openPreviewWindow = () => {
    const previewWindow = window.open(
      "",
      "_blank",
      "popup,width=1100,height=800",
    );
    if (!previewWindow) {
      setIsPreviewPopupBlocked(true);
      return;
    }

    const popupDocument = previewWindow.document;
    const header = popupDocument.createElement("header");
    const title = popupDocument.createElement("strong");
    const hint = popupDocument.createElement("span");
    const closeButton = popupDocument.createElement("button");
    const previewFrame = popupDocument.createElement("iframe");

    previewWindow.opener = null;
    previewWindow.document.title = `Preview - ${artifact?.title || "Generated project"}`;
    popupDocument.documentElement.style.height = "100%";
    popupDocument.body.style.cssText =
      "height:100%;margin:0;display:grid;grid-template-rows:auto minmax(0,1fr);background:#121314;color:#e5e5e5;font:13px system-ui,sans-serif";

    header.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px 14px;border-bottom:1px solid #ffffff1a";
    title.textContent = artifact?.title?.trim() || "Artifact preview";
    hint.textContent = "Live preview";
    hint.style.cssText = "margin-left:10px;color:#999;font-size:11px";
    closeButton.type = "button";
    closeButton.textContent = "Close";
    closeButton.style.cssText =
      "padding:5px 10px;border:1px solid #ffffff24;border-radius:6px;background:#ffffff0d;color:#ddd;cursor:pointer";
    closeButton.addEventListener("click", () => previewWindow.close());
    header.append(title, hint, closeButton);

    previewFrame.title = `Preview of ${artifact?.title || "generated project"}`;
    previewFrame.setAttribute("sandbox", "allow-scripts");
    previewFrame.referrerPolicy = "no-referrer";
    previewFrame.style.cssText = "width:100%;height:100%;border:0;background:white";
    previewFrame.srcdoc = previewDocument;
    popupDocument.body.replaceChildren(header, previewFrame);

    previewWindowRef.current = previewWindow;
    previewFrameRef.current = previewFrame;
    setIsPreviewPopupBlocked(false);
  };

  const reloadPreview = () => {
    setPreviewVersion((version) => version + 1);

    const previewWindow = previewWindowRef.current;
    const previewFrame = previewFrameRef.current;
    if (previewWindow && !previewWindow.closed && previewFrame) {
      previewFrame.srcdoc = previewDocument;
    }
  };

  const handleResizeKeyDown = (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setWidth((currentWidth) =>
        Math.min(Math.min(520, window.innerWidth * 0.45), currentWidth + 20),
      );
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setWidth((currentWidth) => Math.max(240, currentWidth - 20));
    }
  };

  const copyFile = async (content) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }

    window.setTimeout(() => setCopyStatus("idle"), 1800);
  };

  const updateFileContent = (content) => {
    if (!activeFile) return;

    setFileEdits((currentEdits) => ({
      ...currentEdits,
      [artifactKey]: {
        ...currentEdits[artifactKey],
        [activeFile.name]: content ?? "",
      },
    }));
  };

  const downloadFile = (file) => {
    const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name.split("/").pop();
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <AnimatePresence initial={false}>
        {!isCollapsed && (
          <motion.aside
            key="artifact-panel"
            aria-label="Artifacts"
            initial={{ width: 0 }}
            animate={{ width }}
            exit={{ width: 0 }}
            style={{ flex: "0 0 auto", minWidth: 0 }}
            transition={
              isResizing
                ? { duration: 0 }
                : { type: "spring", stiffness: 320, damping: 34 }
            }
            className={`relative hidden min-w-0 shrink-0 overflow-hidden border-l border-white/10 bg-white/[0.025] md:flex md:flex-col ${
              isResizing ? "select-none" : ""
            }`}
          >
      {!isCollapsed && (
        <div
          role="separator"
          aria-label="Resize artifacts sidebar"
          aria-orientation="vertical"
          aria-valuemin={240}
          aria-valuemax={Math.max(
            240,
            Math.min(520, Math.round(window.innerWidth * 0.45)),
          )}
          aria-valuenow={Math.round(width)}
          tabIndex={0}
          onKeyDown={handleResizeKeyDown}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            setIsResizing(true);
          }}
          onPointerMove={(event) => {
            if (isResizing) resizeTo(event.clientX);
          }}
          onPointerUp={() => setIsResizing(false)}
          onPointerCancel={() => setIsResizing(false)}
          className="group absolute -left-1.5 top-0 z-20 hidden h-full w-3 cursor-col-resize touch-none md:block"
        >
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition group-hover:bg-white/30 group-focus-visible:bg-white/50" />
        </div>
      )}

      <div className="flex h-[54px] w-full shrink-0 items-center gap-2 border-b border-white/[0.08] px-3">
        <button
          type="button"
          aria-label="Collapse artifacts sidebar"
          title="Collapse artifacts"
          onClick={() => setIsCollapsed(true)}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9b9ba0] transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.7"
            viewBox="0 0 24 24"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#cfcfcf]">
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
            viewBox="0 0 24 24"
          >
            <path d="m8 8 3-3-3-3M16 16l-3 3 3 3" transform="translate(0 1)" />
          </svg>
        </div>
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
          {artifact?.title?.trim() || "Artifacts"}
        </h2>
        {activeFile && (
          <button
            type="button"
            aria-label={copyStatus === "failed" ? "Copy failed" : "Copy active file"}
            title={copyStatus === "copied" ? "Copied" : copyStatus === "failed" ? "Copy failed" : "Copy active file"}
            onClick={() => copyFile(activeFile.content)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#aaa] transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.6"
              viewBox="0 0 24 24"
            >
              <rect x="8" y="8" width="12" height="12" rx="2" />
              <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
            </svg>
          </button>
        )}
        <div
          role="tablist"
          aria-label="Artifact view"
          className="flex shrink-0 items-center rounded-lg bg-white/[0.06] p-1"
        >
          {["code", "preview"].map((tab) => (
            <button
              key={tab}
              id={`artifact-tab-${tab}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              aria-controls="artifact-view-panel"
              onClick={() => setActiveTab(tab)}
              className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium capitalize transition ${
                activeTab === tab
                  ? "bg-white/[0.1] text-white shadow-sm"
                  : "text-[#888] hover:text-white"
              } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}
            >
              {tab}
            </button>
          ))}
        </div>
        {activeTab === "preview" && previewDocument && (
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={openPreviewWindow}
              aria-label="Open preview in a separate window"
              title="Open preview in a separate window"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#aaa] transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.7"
                viewBox="0 0 24 24"
              >
                <path d="M14 4h6v6m-1-5-9 9" />
                <path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={reloadPreview}
              aria-label="Reload preview"
              title="Reload preview"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#aaa] transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.7"
                viewBox="0 0 24 24"
              >
                <path d="M20 7v5h-5M4 17v-5h5" />
                <path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" />
              </svg>
            </button>
          </div>
        )}
        {activeTab === "code" && activeFile && (
          <button
            type="button"
            onClick={() => downloadFile(activeFile)}
            aria-label={`Save ${activeFile.name}`}
            title={`Save ${activeFile.name}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#aaa] transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.6"
              viewBox="0 0 24 24"
            >
              <path d="M12 3v12m-4-4 4 4 4-4" />
              <path d="M5 17v3h14v-3" />
            </svg>
          </button>
        )}
      </div>
      {isPreviewPopupBlocked && activeTab === "preview" && (
        <p
          role="status"
          className="shrink-0 border-b border-white/[0.07] bg-[#151617] px-3 py-1 text-[10px] text-amber-200"
        >
          Pop-up blocked. Allow pop-ups to open the preview.
        </p>
      )}
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === "preview" ? (
            <motion.div
              key="artifact-preview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              id="artifact-view-panel"
              role="tabpanel"
              aria-labelledby="artifact-tab-preview"
              className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white"
            >
              {previewDocument ? (
                <iframe
                  key={previewVersion}
                  title={`Preview of ${artifact?.title || "generated project"}`}
                  srcDoc={previewDocument}
                  sandbox="allow-scripts"
                  referrerPolicy="no-referrer"
                  className="block h-full min-h-0 w-full min-w-0 flex-1 border-0 bg-white"
                />
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center bg-[#121314] p-6 text-center">
                  <p className="text-sm font-medium text-white">
                    No HTML file to preview
                  </p>
                  <p className="mt-2 max-w-xs text-xs leading-5 text-[#888]">
                    Add an .html file to this artifact to open an interactive preview.
                  </p>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="artifact-code"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              id="artifact-view-panel"
              role="tabpanel"
              aria-labelledby="artifact-tab-code"
              className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#121314]"
            >
              {files.length > 0 ? (
                <>
                  <div
                    role="group"
                    aria-label="Artifact files"
                    className="artifact-scroll-area flex shrink-0 gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#151617] px-2 py-1"
                  >
                    {editedFiles.map((file) => (
                      <button
                        key={file.name}
                        type="button"
                        aria-pressed={activeFile?.name === file.name}
                        title={file.name}
                        onClick={() => setActiveFileName(file.name)}
                        className={`flex max-w-48 shrink-0 items-center gap-2 rounded-md px-2.5 py-1.5 text-[11px] transition ${
                          activeFile?.name === file.name
                            ? "bg-white/[0.1] text-white"
                            : "text-[#96969b] hover:bg-white/[0.05] hover:text-white"
                        } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}
                      >
                        <span className="text-[9px] font-semibold text-[#aaa]">
                          {getFileIcon(file.name)}
                        </span>
                        <span className="truncate">{file.name}</span>
                      </button>
                    ))}
                  </div>
                  <div className="min-h-0 flex-1 overflow-hidden">
                    {activeFile && (
                      <Suspense
                        fallback={
                          <div className="flex h-full items-center justify-center text-xs text-[#888]">
                            Loading editor...
                          </div>
                        }
                      >
                        <MonacoEditor
                          height="100%"
                          language={getLanguage(activeFile.name)}
                          theme="vs-dark"
                          value={activeFile.content}
                          onChange={updateFileContent}
                          options={{
                            automaticLayout: true,
                            fontSize: 12,
                            minimap: { enabled: false },
                            scrollBeyondLastLine: false,
                            wordWrap: "on",
                            padding: { top: 10, bottom: 10 },
                          }}
                        />
                      </Suspense>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <p className="text-sm font-medium text-white">No files yet</p>
                  <p className="mt-2 max-w-xs text-xs leading-5 text-[#888]">
                    Generated files will appear here so you can edit their code.
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
          </motion.aside>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {isCollapsed && (
          <motion.button
            key="expand-artifacts"
            type="button"
            aria-label="Expand artifacts sidebar"
            title="Expand artifacts"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            transition={{ duration: 0.18 }}
            onClick={() => setIsCollapsed(false)}
            className="absolute right-0 top-1/2 z-30 hidden h-12 w-8 -translate-y-1/2 items-center justify-center rounded-l-xl border border-r-0 border-white/10 bg-[#151617]/95 text-[#aaa] shadow-lg transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:flex"
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

export default Artifact;