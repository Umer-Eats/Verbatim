export async function readApiResponse(response: Response) {
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? "The server returned an invalid response. Please try again."
        : `Could not load Verbatim (HTTP ${response.status}). Please try again shortly.`,
    );
  }
  if (!response.ok)
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : `Could not load Verbatim (HTTP ${response.status}). Please try again shortly.`,
    );
  return data;
}
