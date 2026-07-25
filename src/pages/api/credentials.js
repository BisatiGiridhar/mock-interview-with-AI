export default async function handler(req, res) {
  // Keyless operation: no API keys required
  res.status(200).json({ messages: [] });
}
