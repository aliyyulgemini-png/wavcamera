export async function putToR2(signedUrl, file, headers = {}) {
  const response = await fetch(signedUrl, {
    method: "PUT",
    headers, // Content-Type harus persis seperti dari backend
    body: file,
  });
  if (!response.ok) {
    throw new Error("Gagal mengunggah file ke penyimpanan.");
  }
}
