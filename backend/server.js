
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

if (!process.env.GROQ_API_KEY) {
  console.error("Groq API key is missing. Check your .env file.");
  process.exit(1);
}

// Test route
app.get("/", (req, res) => {
  res.send("AskBot backend is running with Groq AI!");
});

// Chat API
app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;

    // Validate messages
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Please enter a message.",
      });
    }

    // Prepare conversation history
    const conversation = messages
      .filter(
        (item) =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string" &&
          item.content.trim()
      )
      .slice(-20)
      .map((item) => ({
        role: item.role,
        content: item.content.trim(),
      }));

    if (
      conversation.length === 0 ||
      conversation[conversation.length - 1].role !== "user"
    ) {
      return res.status(400).json({
        error: "Please enter a valid message.",
      });
    }

    // Send request to Groq AI
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",

          messages: [
            {
              role: "system",
              content:
                "You are AskBot, a friendly, intelligent and helpful AI assistant. Give clear, accurate and concise answers in simple language. Be polite and professional. Use proper headings, bullet points and numbered lists whenever helpful. IMPORTANT FORMATTING RULES: When the user requests information in tabular form, ALWAYS generate a valid GitHub Flavored Markdown table. Include a header row and a separator row using |---|. Put each row on a separate line. Never put a table inside a code block. Do not replace tables with plain text or paragraphs. Use bold formatting for important terms, but avoid excessive bold text. Use consistent font-friendly Markdown formatting. When providing programming code, use properly labelled code blocks. For normal questions, answer naturally without forcing a table. Remember previous messages in the conversation when answering follow-up questions. If you do not know something, admit it honestly.",
            },
            ...conversation,
          ],

          temperature: 0.7,
          max_tokens: 1000,
        }),
      }
    );

    const data = await response.json();

    // Handle Groq API errors
    if (!response.ok) {
      console.error("Groq API error:", data);

      return res.status(500).json({
        error: "AI could not generate a response. Please try again.",
      });
    }

    // Get AI-generated answer
    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      throw new Error("No response received from Groq.");
    }

    // Send response to frontend
    res.json({ reply });

  } catch (error) {
    console.error("Chat error:", error.message);

    res.status(500).json({
      error: "Sorry, AskBot is unable to respond right now. Please try again.",
    });
  }
});

// Start server
const PORT = 5000;

app.listen(PORT, () => {
  console.log(`AskBot backend running on port ${PORT}`);
});
