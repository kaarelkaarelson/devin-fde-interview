"use client";

import { useEffect, useRef } from "react";
import { recordAuditView } from "./actions";

// Logs exactly one audit.viewed per browser session (persisted in
// sessionStorage), so opening the audit page once is recorded but tab
// switches, nav, and reloads within the session don't re-log.
export function LogAuditView() {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    if (sessionStorage.getItem("auditViewLogged") === "1") return;
    sessionStorage.setItem("auditViewLogged", "1");
    void recordAuditView();
  }, []);

  return null;
}
