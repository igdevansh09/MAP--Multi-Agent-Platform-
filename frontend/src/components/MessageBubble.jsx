import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import ReactMarkdown from "react-markdown";
import { PrismAsync as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import remarkGfm from "remark-gfm";

const languageAliases = {
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  ts: "typescript",
  py: "python",
  sh: "bash",
  shell: "bash",
  yml: "yaml",
  html: "markup",
  xml: "markup",
  md: "markdown",
  rb: "ruby",
  rs: "rust",
  "c++": "cpp",
  "c#": "csharp",
};

const resolveCodeLanguage = (className) => {
  const languageMatch = /language-([^\s]+)/i.exec(className || "");
  if (!languageMatch) {
    return null;
  }

  const label = languageMatch[1].toLowerCase().split(/[\\/]/).pop();
  const extension = label.includes(".") ? label.split(".").pop() : label;
  const language = languageAliases[extension] || extension;

  return SyntaxHighlighter.supportedLanguages.includes(language)
    ? language
    : null;
};

const codeBlockClassName =
  "block whitespace-pre overflow-x-auto px-4 py-4 font-mono text-[0.75rem]";
const inlineCodeClassName =
  "rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[0.9em]";

const codeTheme = {
  ...oneDark,
  'pre[class*="language-"]': {
    ...oneDark['pre[class*="language-"]'],
    background: "transparent",
    backgroundColor: "transparent",
    color: "#d4d4d4",
  },
  'code[class*="language-"]': {
    ...oneDark['code[class*="language-"]'],
    background: "transparent",
    backgroundColor: "transparent",
    color: "#d4d4d4",
  },
  comment: { color: "#858b98", fontStyle: "italic" },
  prolog: { color: "#858b98" },
  doctype: { color: "#858b98" },
  cdata: { color: "#858b98" },
  punctuation: { color: "#b8bec9" },
  property: { color: "#e5a56b" },
  tag: { color: "#e58b78" },
  boolean: { color: "#d7a8e8" },
  number: { color: "#d7a8e8" },
  constant: { color: "#d7a8e8" },
  symbol: { color: "#d7a8e8" },
  deleted: { color: "#e58b78" },
  selector: { color: "#c5c97b" },
  "attr-name": { color: "#e5a56b" },
  string: { color: "#a8c987" },
  char: { color: "#a8c987" },
  builtin: { color: "#e5a56b" },
  inserted: { color: "#a8c987" },
  operator: { color: "#d4d4d4" },
  entity: { color: "#e5a56b", cursor: "help" },
  url: { color: "#a8c987" },
  variable: { color: "#d4d4d4" },
  atrule: { color: "#d7a8e8" },
  "attr-value": { color: "#a8c987" },
  function: { color: "#e5c07b" },
  "class-name": { color: "#e5c07b" },
  keyword: { color: "#d7a8e8" },
  regex: { color: "#a8c987" },
  important: { color: "#e58b78", fontWeight: "bold" },
};

function CodeBlock({ language, code }) {
  const [copyStatus, setCopyStatus] = useState("idle");
  const statusTimerRef = useRef(null);

  useEffect(
    () => () => {
      window.clearTimeout(statusTimerRef.current);
    },
    [],
  );

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }

    window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(
      () => setCopyStatus("idle"),
      1800,
    );
  };

  return (
    <div className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.025] px-4 py-2">
        <span className="font-mono text-[0.65rem] font-medium uppercase tracking-wider text-[#969ba5]">
          {language}
        </span>
        <button
          type="button"
          onClick={copyCode}
          aria-live="polite"
          className="rounded-md px-2 py-1 text-[0.7rem] text-[#aeb3bd] transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {copyStatus === "copied"
            ? "Copied"
            : copyStatus === "failed"
              ? "Copy failed"
              : "Copy"}
        </button>
      </div>
      <SyntaxHighlighter
        language={language}
        style={codeTheme}
        customStyle={{
          background: "transparent",
          fontSize: "0.75rem",
          margin: 0,
          padding: "1rem",
        }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

const markdownComponents = {
  p: ({ children }) => (
    <p className="mb-3 last:mb-0 whitespace-pre-wrap break-words leading-7">
      {children}
    </p>
  ),
  h1: ({ children }) => (
    <h1 className="mb-3 mt-5 text-xl font-semibold text-white first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 mt-4 text-lg font-semibold text-white first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 mt-4 text-base font-semibold text-white first:mt-0">
      {children}
    </h3>
  ),
  ul: ({ children }) => (
    <ul className="mb-3 list-disc space-y-1 pl-6 last:mb-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-3 list-decimal space-y-1 pl-6 last:mb-0">{children}</ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-sky-300 underline decoration-sky-300/40 underline-offset-2 hover:text-sky-200"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-2 border-white/20 pl-4 text-white/70">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <div className="my-3 max-w-full overflow-x-auto rounded-xl border border-white/[0.09] bg-[#151617] text-xs leading-5 shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
      {children}
    </div>
  ),
  code: ({ children, className }) => {
    const language = resolveCodeLanguage(className);

    if (language) {
      return (
        <CodeBlock
          language={language}
          code={String(children).replace(/\n$/, "")}
        />
      );
    }

    return (
      <code
        className={
          className
            ? `${className} ${codeBlockClassName}`
            : inlineCodeClassName
        }
      >
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <table className="my-3 w-full border-collapse text-left text-xs">
      {children}
    </table>
  ),
  th: ({ children }) => (
    <th className="border border-white/10 bg-white/[0.06] px-3 py-2 font-semibold text-white">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-white/10 px-3 py-2 align-top">{children}</td>
  ),
  hr: () => <hr className="my-4 border-white/10" />,
};

function MessageImages({ images }) {
  const imageUrls = Array.isArray(images)
    ? images.filter(
        (image) =>
          typeof image === "string" &&
          (/^https?:\/\//i.test(image) ||
            /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i.test(image)),
      )
    : [];
  const [loadedImages, setLoadedImages] = useState(() => new Set());
  const [failedImages, setFailedImages] = useState(() => new Set());
  const [selectedImage, setSelectedImage] = useState(null);
  const closeButtonRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!selectedImage) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedImage(null);
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (triggerRef.current?.isConnected) {
        triggerRef.current.focus();
      }
    };
  }, [selectedImage]);

  if (imageUrls.length === 0) {
    return null;
  }

  return (
    <div
      className={
        loadedImages.size > 0
          ? "scrollbar-hidden mb-3 flex w-full max-w-full snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2"
          : "relative"
      }
    >
      {imageUrls.map((image, index) => {
        if (failedImages.has(index)) {
          return null;
        }

        const isLoaded = loadedImages.has(index);
        return (
          <motion.button
            key={`${image}-${index}`}
            type="button"
            aria-label={`View image ${index + 1} full screen`}
            onClick={(event) => {
              triggerRef.current = event.currentTarget;
              setSelectedImage(image);
            }}
            whileHover={isLoaded ? { scale: 1.025 } : undefined}
            whileTap={isLoaded ? { scale: 0.985 } : undefined}
            className={
              isLoaded
                ? "shrink-0 snap-start cursor-zoom-in rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                : "absolute left-0 top-0 h-px w-px overflow-hidden opacity-0"
            }
            tabIndex={isLoaded ? 0 : -1}
          >
            <img
              src={image}
              alt=""
              aria-hidden="true"
              loading="eager"
              decoding="async"
              onLoad={() =>
                setLoadedImages((current) => new Set(current).add(index))
              }
              onError={() =>
                setFailedImages((current) => new Set(current).add(index))
              }
              className={
                isLoaded
                  ? "h-36 w-48 rounded-xl border border-white/10 bg-white/[0.03] object-contain"
                  : "h-px w-px opacity-0"
              }
            />
          </motion.button>
        );
      })}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Image preview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => setSelectedImage(null)}
          >
            <motion.button
              ref={closeButtonRef}
              type="button"
              aria-label="Close image preview"
              onClick={() => setSelectedImage(null)}
              whileHover={{ rotate: 90, scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="m18 6-12 12M6 6l12 12" />
              </svg>
            </motion.button>
            <motion.img
              src={selectedImage}
              alt="Expanded image preview"
              onClick={(event) => event.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="max-h-[92vh] max-w-[94vw] object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MessageBubble({ role, content, images }) {
  const isUserMessage = role === "user";

  return (
    <motion.article
      aria-label={isUserMessage ? "Your message" : "MAP response"}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={isUserMessage ? "flex justify-end" : "flex items-start gap-3"}
    >
      {!isUserMessage && (
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-[10px] font-semibold tracking-wide text-white/80"
        >
          MAP
        </span>
      )}
      {isUserMessage ? (
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-3xl border border-white/10 bg-white/[0.07] px-4 py-3 text-sm leading-6 text-white shadow-[0_8px_24px_rgba(0,0,0,0.15)] backdrop-blur">
          {content}
        </p>
      ) : (
        <div className="max-w-[85%] min-w-0 py-1 text-sm text-[#e4e4e4]">
          <MessageImages images={images} />
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={markdownComponents}
          >
            {content}
          </ReactMarkdown>
        </div>
      )}
    </motion.article>
  );
}

export default MessageBubble;