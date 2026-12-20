import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { z } from "zod";
import { check, Failure } from "./db.js";
export interface Services {
  send: (email: string) => Promise<void>;
  verify: (email: string, code: string) => Promise<string>;
  identify: (token: string) => Promise<string>;
  save: (bucket: string, id: string, data: Buffer) => Promise<void>;
  read: (bucket: string, id: string) => Promise<Buffer>;
  discard: (bucket: string, id: string) => Promise<void>;
}
export function supabase(): Services {
  const url = process.env.SUPABASE_URL!;
  const auth = () =>
    createClient(url, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    }).auth;
  const storage = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  }).storage;
  return {
    async send(email) {
      const { error } = await auth().signInWithOtp({ email });
      check(!error, "Could not send a code. Try again later.", 429);
    },
    async verify(email, token) {
      const { data } = await auth().verifyOtp({ email, token, type: "email" });
      check(
        data.session?.user.email_confirmed_at,
        "Code invalid or expired",
        401,
      );
      return data.session.access_token;
    },
    async identify(token) {
      const { data } = await auth().getUser(token);
      check(
        data.user?.email_confirmed_at && !data.user.is_anonymous,
        "Verify your email again",
        401,
      );
      return data.user.id;
    },
    async save(bucket, id, data) {
      const { error } = await storage
        .from(bucket)
        .upload(id, data, { contentType: "image/webp", upsert: false });
      check(!error, "Storage unavailable", 503);
    },
    async read(bucket, id) {
      const { data } = await storage.from(bucket).download(id);
      check(data, "Unavailable", 404);
      return Buffer.from(await data.arrayBuffer());
    },
    async discard(bucket, id) {
      await storage.from(bucket).remove([id]);
    },
  };
}
export async function sanitize(data: Buffer) {
  check(
    data.length > 0 && data.length <= 4000000,
    "Select an image up to 4 MB",
    400,
  );
  try {
    if (!(
      data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ||
      data.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) ||
      (data.toString("ascii", 0, 4) === "RIFF" &&
        data.toString("ascii", 8, 12) === "WEBP")
    ))
      throw Error();
    const input = sharp(data, {
      limitInputPixels: 20000000,
      failOn: "warning",
    });
    const meta = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format) || (meta.pages || 1) > 1)
      throw Error();
    return await input.rotate().webp({ quality: 92 }).toBuffer();
  } catch {
    throw new Failure("Choose a valid JPEG, PNG or WebP under 20 megapixels");
  }
}
const ratio = z.number().min(0).max(1);
export const masks = z
  .array(
    z.object({ x: ratio, y: ratio, w: ratio.positive(), h: ratio.positive() }),
  )
  .min(1)
  .max(100);
export async function flatten(file: Buffer, boxes: z.infer<typeof masks>) {
  const image = sharp(file);
  const { width, height } = await image.metadata();
  return image
    .composite(
      boxes.map((b) => {
        const left = Math.floor(b.x * width),
          top = Math.floor(b.y * height);
        return {
          left,
          top,
          input: {
            create: {
              width: Math.min(width - left, Math.ceil(b.w * width) + 1),
              height: Math.min(height - top, Math.ceil(b.h * height) + 1),
              channels: 3 as const,
              background: "#000",
            },
          },
        };
      }),
    )
    .webp({ lossless: true })
    .toBuffer();
}
