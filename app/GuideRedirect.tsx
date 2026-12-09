"use client";

import { useEffect } from "react";

const guideAnchors = new Set(["#start", "#edit", "#photo", "#save", "#copy", "#notes"]);

export function GuideRedirect() {
  useEffect(() => {
    function redirectGuideAnchor() {
      const { hash } = window.location;
      if (guideAnchors.has(hash)) window.location.replace(`/guide${hash}`);
    }

    redirectGuideAnchor();
    window.addEventListener("hashchange", redirectGuideAnchor);
    return () => window.removeEventListener("hashchange", redirectGuideAnchor);
  }, []);

  return null;
}
