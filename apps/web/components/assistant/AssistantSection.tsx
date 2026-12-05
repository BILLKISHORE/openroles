"use client";

import { useEffect, useRef } from "react";

import "./assistant.css";

interface AssistantSectionProps {
  heading: string;
  intro: string;
}

interface AssistantMountModule {
  AssistantMount: { start: () => Promise<unknown> };
}

const MOUNT_SCRIPT = "/assistant/mount.js";

/**
 * The assistant section. The browser runtime in /runtime fills the data-ns-slot elements.
 *
 * The runtime and the mount script are native ES modules in public/, loaded by URL at
 * run time. They are never bundled: the runtime must stay byte-for-byte as upstream
 * ships it, and the action modules import each other by URL.
 */
export function AssistantSection({ heading, intro }: AssistantSectionProps) {
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current) {
      return;
    }
    hasStarted.current = true;
    const url = new URL(MOUNT_SCRIPT, window.location.origin).href;
    import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)
      .then((mount: AssistantMountModule) => mount.AssistantMount.start())
      .catch((error: unknown) => {
        const status = document.querySelector("#assistant-status");
        if (status) {
          status.textContent = "The assistant could not load. You can still use the page directly.";
        }
        console.error("Assistant script failed to load", error);
      });
  }, []);

  return (
    <section id="assistant" className="assistant" aria-labelledby="assistant-heading">
      <div className="assistant-intro">
        <h2 id="assistant-heading" className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          {heading}
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">{intro}</p>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          The assistant runs in your browser. Your messages and the page data it reads go to the AI
          provider shown in the settings below. You confirm anything that cannot be undone before it
          happens.
        </p>
        <p id="assistant-status" role="status" className="assistant-status">
          Connecting the assistant… If this message stays, the assistant could not load. You can
          still use the page directly.
        </p>
      </div>
      {/* The runtime owns everything inside #agent-app. React renders it once and never updates it. */}
      <div id="agent-app" suppressHydrationWarning>
        <div data-ns-slot="header" />
        <div className="assistant-panels">
          <div data-ns-slot="chat" />
          <div data-ns-slot="agents" />
        </div>
        <div data-ns-slot="settings" />
      </div>
    </section>
  );
}
