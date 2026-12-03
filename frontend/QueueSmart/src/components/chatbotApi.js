// Calls the chatbot endpoint on the backend (user portal).
// Same base URL / cookie-session convention as queueApi.js and AuthContext.jsx.
//
// Expected backend contract:
//   POST /api/chatbot
//   body:     { message: string, history: [{ role: "user" | "assistant", content: string }] }
//   response: { reply: string }
//   errors:   { error: string } with a non-2xx status
const API = "http://localhost:3000/";

export async function sendChatMessage(message, history = []) {
  let response;
  try {
    response = await fetch(`${API}api/chatbot`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history }),
    });
  } catch {
    throw new Error("Unable to connect to the server");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The assistant is unavailable right now");
  return data.reply;
}
