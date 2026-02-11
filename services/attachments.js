import os from "os";
import path from "path";
import fs from "fs/promises";
import { createReadStream } from "fs";
import MSGReader from "@kenjiuno/msgreader";
import { waitForVectorFileCompleted } from "./vectorStore.js";

function sanitizeFilename(name = "file") {
  return path.basename(name).replace(/[^\w.\-]/g, "_");
}

async function uploadFileToOpenAI(openai, filePath, vectorStoreId, images = []) {
  console.log(filePath, "filePathfilePath");
  const ext = path.extname(filePath).toLowerCase().slice(1);
  const file = await openai.files.create({
    file: createReadStream(filePath),
    purpose: "assistants",
    expires_after: { anchor: "created_at", seconds: 86400 },
  });

  // Clean up temp file
  try { await fs.unlink(filePath); } catch {}

  if (["jpg", "jpeg", "png"].includes(ext)) {
    images.push({ id: file.id, fileName: path.basename(filePath) });
  } else if (vectorStoreId) {
    await openai.vectorStores.files.create(vectorStoreId, { file_id: file.id });
    await waitForVectorFileCompleted(openai, vectorStoreId, file.id);
  }
}

export async function uploadAttachmentsToOpenAI(openai, vectorStoreId, attachments = []) {
  const tmpDir = os.tmpdir();

  for (const doc of attachments) {
    let fileName = doc.file_name ?? doc.fileName ?? `upload_${Date.now()}`;
    const ext = String(fileName || "").split(".").pop()?.toLowerCase();
    let base64 = doc.base64_data ?? doc.base64;

    // .msg / .eml / .efl emails
    if (ext === "msg" || ext === "efl" || ext === "eml") {
      if (typeof base64 !== "string") {
        throw new Error(`Attachment '${fileName}' must include 'base64_data' or 'base64'`);
      }

      const buffer = Buffer.from(base64, "base64");
      const msgPath = path.join(tmpDir, sanitizeFilename(fileName));
      await fs.writeFile(msgPath, buffer);

      const reader = new MSGReader.default(new Uint8Array(buffer));
      const msg = reader.getFileData();

      const emailTextPath = path.join(
        tmpDir,
        sanitizeFilename(`${fileName.split(".")[0]}.txt`)
      );

      const emailcontent = (msg?.body || "")
        .replace(/^(?:From|To|Cc)\s*:\s*.*$/gim, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

      await fs.writeFile(emailTextPath, emailcontent, "utf8");
      await uploadFileToOpenAI(openai, emailTextPath, vectorStoreId);

      // Clean original .msg
      try { await fs.unlink(msgPath); } catch {}

      // Visible attachments inside the email
      const emailAttachments = (msg.attachments || []).filter((att) => !att.attachmentHidden);
      for (const att of emailAttachments) {
        const attachmentData = reader.getAttachment(att);
        const fileBuffer = Buffer.from(attachmentData.content);
        const attFileName = sanitizeFilename(att.fileName || `att_${Date.now()}`);
        const attPath = path.join(tmpDir, attFileName);
        await fs.writeFile(attPath, fileBuffer);
        await uploadFileToOpenAI(openai, attPath, vectorStoreId);
      }
    } else {
      // Generic file
      const buffer = Buffer.from(base64, "base64");
      const genericPath = path.join(tmpDir, sanitizeFilename(fileName));
      await fs.writeFile(genericPath, buffer);
      await uploadFileToOpenAI(openai, genericPath, vectorStoreId);
    }
  }
}