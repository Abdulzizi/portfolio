"use client";

import { useEffect, useState } from "react";

export type ArticleHeading = { id: string; label: string; level: 2 | 3 };

export function ArticleReadingTools({ headings }: { headings: ArticleHeading[] }) {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const update = () => {
      const article = document.getElementById("article-content");
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const start = window.scrollY + rect.top;
      const distance = Math.max(1, article.scrollHeight - window.innerHeight * 0.45);
      const next = Math.min(100, Math.max(0, ((window.scrollY - start + 80) / distance) * 100));
      setProgress(next);
    };
    let frame = 0;
    const scheduleUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };
    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!headings.length || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    }, { rootMargin: "-12% 0px -72% 0px" });
    headings.forEach(({ id }) => {
      const heading = document.getElementById(id);
      if (heading) observer.observe(heading);
    });
    return () => observer.disconnect();
  }, [headings]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const input = document.createElement("textarea");
      input.value = window.location.href;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      const succeeded = document.execCommand("copy");
      input.remove();
      setCopied(succeeded);
      if (succeeded) window.setTimeout(() => setCopied(false), 1800);
    }
  }

  return (
    <>
      <div className="article-progress" role="progressbar" aria-label="Article reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <span style={{ transform: `scaleX(${progress / 100})` }} />
      </div>
      <div className="article-tools">
        <button type="button" className="article-copy-link" onClick={copyLink} aria-live="polite">
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
      {headings.length > 1 && (
        <nav className="article-toc" aria-label="On this page">
          <span className="article-toc-title">On this page</span>
          <ol>
            {headings.map((heading) => (
              <li key={heading.id} className={heading.level === 3 ? "is-nested" : undefined}>
                <a href={`#${heading.id}`} aria-current={active === heading.id ? "location" : undefined}>
                  {heading.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </>
  );
}
