import { notFound } from "next/navigation";
import SpotDiffRender from "./SpotDiffRender";

// Build-time only: scripts/render-spotdiff.mjs renders the two Dec 23 images here.
// The page does not exist in production.
export default function SpotDiffPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SpotDiffRender />;
}
