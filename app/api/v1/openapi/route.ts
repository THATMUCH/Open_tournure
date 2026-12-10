import { openApiDocument } from "@/lib/public-api";

export function GET() {
  return Response.json(openApiDocument());
}
