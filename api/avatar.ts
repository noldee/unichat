import { createHash } from "node:crypto";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { authenticatedPost, HttpError } from "../server/http.ts";
import { hasAvatarUpload, requiredEnv, streamAdmin } from "../server/services.ts";

const maxBytes = 2 * 1024 * 1024;
const supportedTypes = ["image/jpeg", "image/png", "image/webp"];

function isSupportedImage(image: Buffer) {
  if (image.length < 12) return false;
  return image.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
    image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    (image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP");
}

export default authenticatedPost(async (request, user) => {
  if (!hasAvatarUpload()) throw new HttpError(503, "La subida de fotos no está configurada.");
  if (!supportedTypes.includes(request.headers["content-type"] ?? "")) {
    throw new HttpError(415, "Elige una imagen JPG, PNG o WebP.");
  }
  if (Number(request.headers["content-length"]) > maxBytes) {
    throw new HttpError(413, "La imagen debe pesar 2 MB como máximo.");
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) {
      request.resume();
      throw new HttpError(413, "La imagen debe pesar 2 MB como máximo.");
    }
    chunks.push(buffer);
  }

  const image = Buffer.concat(chunks);
  if (!isSupportedImage(image)) throw new HttpError(415, "El archivo no es una imagen compatible.");

  const stream = streamAdmin();
  const cloudName = requiredEnv("CLOUDINARY_CLOUD_NAME");
  cloudinary.config({
    cloud_name: cloudName,
    api_key: requiredEnv("CLOUDINARY_API_KEY"),
    api_secret: requiredEnv("CLOUDINARY_API_SECRET"),
    secure: true,
    signature_algorithm: "sha256",
  });

  const publicId = `unichat/avatars/${createHash("sha256").update(user.uid).digest("hex")}`;
  const uploaded = await new Promise<UploadApiResponse>((resolve, reject) => {
    // The Node SDK signs the upload request using the server's API secret.
    const upload = cloudinary.uploader.upload_stream({
      public_id: publicId,
      resource_type: "image",
      type: "upload",
      upload_preset: requiredEnv("CLOUDINARY_AVATAR_UPLOAD_PRESET"),
      overwrite: true,
      invalidate: true,
      allowed_formats: ["jpg", "jpeg", "png", "webp"],
      transformation: [{ width: 512, height: 512, crop: "limit" }],
    }, (error, result) => {
      if (error || !result) reject(error ?? new Error("Missing Cloudinary upload result"));
      else resolve(result);
    });
    upload.on("error", reject);
    upload.end(image);
  });

  const avatar = cloudinary.url(uploaded.public_id, {
    secure: true,
    version: uploaded.version,
    transformation: [{ width: 192, height: 192, crop: "fill", gravity: "auto", fetch_format: "auto", quality: "auto" }],
  });
  await stream.updateUsersPartial({ users: [{ id: user.uid, set: { image: avatar } }] });

  return { image: avatar };
});
