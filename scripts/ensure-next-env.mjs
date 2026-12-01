import { writeFileSync, existsSync } from "node:fs";

const file = "next-env.d.ts";
if (!existsSync(file)) {
  writeFileSync(
    file,
    `/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n\n// NOTE: This file should not be edited\n// see https://nextjs.org/docs/app/api-reference/config/typescript for more information.\n`,
  );
}
