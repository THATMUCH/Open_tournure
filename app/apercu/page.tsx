import { notFound } from "next/navigation";
import { PreviewGallery } from "./preview";

export const metadata = { title: "Demo preview" };

/** Local gallery of new panels. Only available when AI_DEMO_MODE=1, with no API key. */
export default function PreviewPage() {
  if (process.env.AI_DEMO_MODE !== "1") notFound();
  return <PreviewGallery />;
}
