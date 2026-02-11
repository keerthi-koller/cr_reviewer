let _vectorStoreId = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function ensureVectorStore(openai) {
  if (_vectorStoreId) return _vectorStoreId;
  const vs = await openai.vectorStores.create({ name: "vector" });
  _vectorStoreId = vs.id;
  return _vectorStoreId;
}

export async function waitForVectorFileCompleted(openai, vectorStoreId, fileId, {
  intervalMs = 5_000,
  timeoutMs = 5 * 60_000,
} = {}) {
  const start = Date.now();

  while (true) {
    const vsFile = await openai.vectorStores.files.retrieve(fileId, {
      vector_store_id: vectorStoreId,
    });

    console.log("vsFile.status", vsFile.status);
    if (vsFile.status === "completed") return;
    if (vsFile.status === "failed") {
      throw new Error(vsFile?.last_error?.message || "Vector store indexing failed");
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error("Timed out waiting for vector file to complete");
    }
    await sleep(intervalMs);
  }
}
