import { genUploader } from "uploadthing/client";
import type { OurFileRouter } from "@/lib/uploadthing-server";

export const { uploadFiles } = genUploader<OurFileRouter>();
