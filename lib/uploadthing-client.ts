import { genUploader } from "uploadthing/client";
import type { OurFileRouter } from "@/lib/uploadthing-server";

export const { uploadFiles } = genUploader<OurFileRouter>({
  // Evita "TypeError: Failed to execute 'fetch' on 'Window': Illegal invocation"
  // cuando UploadThing invoca la referencia a fetch fuera del contexto de window.
  fetch: (input, init) => globalThis.fetch(input, init),
});
