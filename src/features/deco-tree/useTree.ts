"use client";

import { useEffect, useState } from "react";
import type { PortalSession } from "@/lib/portal-data";
import { errorMessage, fetchTree } from "./api";
import type { Tree } from "./types";

export function useTree(session: PortalSession, ownerId: string) {
  const [tree, setTree] = useState<Tree | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchTree(session, ownerId)
      .then((result) => {
        if (active) { setTree(result); setError(""); }
      })
      .catch((reason) => {
        if (active) setError(errorMessage(reason));
      });
    return () => { active = false; };
  }, [session, ownerId]);

  return { tree, setTree, error };
}
