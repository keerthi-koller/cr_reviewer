import "dotenv/config";
import { getOpenAI } from "./services/openaiClient.js";
import { ensureVectorStore } from "./services/vectorStore.js";
import { uploadAttachmentsToOpenAI } from "./services/attachments.js";
import { toUiFieldNames } from "./utils/fields.js";
import { getPrompts } from "./config/prompts.js";
import {
  headAgentVector,
  tailAgentVector,
  attachmentAgentVector,
  vectorForAllRuleBooks,
} from "./config/vectors.js";
import { MODEL, MAX_SIZE } from "./config/constants.js";

//remove this
import path from "path";
import fs from "fs";

// Google Cloud Function (Gen 2) HTTP trigger
export const callAgents = async (req, res) => {
  console.log("called");
  try {
    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    const contentType = req.headers["content-type"] || "";
    if (!contentType.includes("application/json")) {
      return res.status(415).json({ error: "Content-Type must be application/json" });
    }

    const contentLength = Number(req.headers["content-length"] || 0);
    if (contentLength && contentLength > MAX_SIZE) {
      return res.status(413).json({ error: "Payload too large", maxSize: "25MB" });
    }

    // In GCF, req.body is already parsed JSON (unless raw). Safeguard:
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});

    const openai = getOpenAI();
    const vectorStoreId = await ensureVectorStore(openai);

    const { attachments, ...ip_details } = body.input_details || {};
    const uiFieldNames = toUiFieldNames(ip_details);

    const { headAgentPrompt, tailAgentPrompt, attachmentAgentPrompt, validationAgentPrompt } = getPrompts();

    // // Build prompts
    let headPrompt = `${headAgentPrompt}\nHere is the input details: ${JSON.stringify(uiFieldNames)}`;
    let tailPrompt = `${tailAgentPrompt}\nHere is the input details: ${JSON.stringify(uiFieldNames)}`;
    let validationPrompt = `${validationAgentPrompt}\nHere is the input details: ${JSON.stringify(uiFieldNames)}`;

    // // Head Agent
    const responseForHeadAgent = await openai.responses.create({
      model: MODEL,
      input: [
        { role: "system", content: [{ type: "input_text", text: "Read the vector store for the Rule Book" }] },
        { role: "user", content: [{ type: "input_text", text: headPrompt }] },
      ],
      tools: [{ type: "file_search", vector_store_ids: headAgentVector }],
    });
    const head = path.join(process.cwd(), "head.txt");
    fs.writeFileSync(head, responseForHeadAgent.output_text, "utf8");

    // // Tail Agent
    tailPrompt += `\n\nHere is the output of Head Agent: ${JSON.stringify(responseForHeadAgent.output_text)}`;

    const responseForTailAgent = await openai.responses.create({
      model: MODEL,
      input: [
        { role: "system", content: [{ type: "input_text", text: "Read the vector store for the Rule Book" }] },
        { role: "user", content: [{ type: "input_text", text: tailPrompt }] },
      ],
      tools: [{ type: "file_search", vector_store_ids: tailAgentVector }],
    });
    const tail = path.join(process.cwd(), "tail.txt");
    fs.writeFileSync(tail, responseForTailAgent.output_text, "utf8");

    // // Attachments => upload & add vector store
    if (Array.isArray(attachments) && attachments.length) {
      await uploadAttachmentsToOpenAI(openai, vectorStoreId, attachments);
    }

    const ids = await openai.vectorStores.files.list(vectorStoreId);
    console.log(ids.data.length, "DATAs COUNT");
    const attachmentVectors = [...attachmentAgentVector, vectorStoreId];
    const allRuleVectors = [...vectorForAllRuleBooks, vectorStoreId];

    // // Attachment Agent
    let attachmentPrompt = `${attachmentAgentPrompt}\n\nHere is the output of Tail Agent: ${JSON.stringify(responseForTailAgent.output_text)}`;

    const responseForAttachment = await openai.responses.create({
      model: MODEL,
      input: [
        { role: "system", content: [{ type: "input_text", text: "Read the vector store for the Rule Book and read all the attachments provided in the vector store" }] },
        { role: "user", content: [{ type: "input_text", text: attachmentPrompt }] },
      ],
      tools: [{ type: "file_search", vector_store_ids: attachmentVectors }],
    });
    const attachment = path.join(process.cwd(), "attachment.txt");
    fs.writeFileSync(attachment, responseForAttachment.output_text, "utf8");

    // // Validation Agent
    validationPrompt += `\nhere is the output of Head Agent: ${JSON.stringify(responseForHeadAgent.output_text)},`
      + ` \n Here is the output of Tail Agent: ${JSON.stringify(responseForTailAgent.output_text)},`
      + ` and \nHere is the output of Attachment Agent: ${JSON.stringify(responseForAttachment.output_text)}`;

    const responseForValidation = await openai.responses.create({
      model: MODEL,
      input: [
        { role: "system", content: [{ type: "input_text", text: "Read the vector store for the Rule Book and read all the attachments provided in the vector store" }] },
        { role: "user", content: [{ type: "input_text", text: validationPrompt }] },
      ],
      tools: [{ type: "file_search", vector_store_ids: allRuleVectors }],
    });

    // Try to parse final output as JSON; fallback to raw text
    let payload;
    try {
      payload = JSON.parse(responseForValidation.output_text);
    } catch {
      payload = { text: responseForValidation.output_text };
    }

    const validation = path.join(process.cwd(), "validation.txt");
    fs.writeFileSync(validation, responseForValidation.output_text, "utf8");

    return res.status(200).json({ data: payload });
  } catch (err) {
    console.error(err);
    return res.status(400).json({ error: "Invalid JSON / processing error", details: String(err.message || err) });
  }
};
