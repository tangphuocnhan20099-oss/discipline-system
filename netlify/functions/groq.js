const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

exports.handler = async function handler(event) {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { error: { message: "Method not allowed" } });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return jsonResponse(500, {
      error: {
        message: "Thiếu biến môi trường GROQ_API_KEY."
      }
    });
  }

  try {
    const payload = JSON.parse(event.body || "{}");
    const groqResponse = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    const body = await groqResponse.text();
    return {
      statusCode: groqResponse.status,
      headers: {
        "Content-Type": groqResponse.headers.get("content-type") || "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      },
      body
    };
  } catch (error) {
    return jsonResponse(500, {
      error: {
        message: error.message || "Không gọi được Groq."
      }
    });
  }
};

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(payload)
  };
}
