import { rpc, v1 } from "@/lib/v1";

export const GET = (req: Request) => v1(req, "v1-sites", (hash) => rpc("api_list_sites", { p_hash: hash }));
