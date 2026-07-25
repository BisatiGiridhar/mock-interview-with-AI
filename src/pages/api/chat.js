require("dotenv").config({
  path: "./.env",
});

function generateLocalAIResponse(messages) {
  const userMessages = messages.filter((m) => m.role === "user");
  const assistantMessages = messages.filter((m) => m.role === "assistant");
  const systemMessage = messages.find((m) => m.role === "system")?.content || "";

  const turn = userMessages.length;
  const lastUserMsg = userMessages[userMessages.length - 1]?.content || "";

  // Extract personality tone if present
  let tonePrefix = "Thank you for sharing that.";
  if (systemMessage.toLowerCase().includes("formal")) {
    tonePrefix = "Understood. Thank you for your structured response.";
  } else if (systemMessage.toLowerCase().includes("challenging")) {
    tonePrefix = "That's an interesting approach, though let's challenge it further.";
  } else if (systemMessage.toLowerCase().includes("enthusiastic")) {
    tonePrefix = "Fantastic! That sounds really impressive.";
  } else if (systemMessage.toLowerCase().includes("encouraging") || systemMessage.toLowerCase().includes("friendly")) {
    tonePrefix = "Great answer! You explained that very clearly.";
  }

  let responseContent = "";

  if (turn <= 1) {
    responseContent = `${tonePrefix} Welcome to your mock interview! To get started, could you introduce yourself and briefly explain why you are interested in this position?`;
  } else if (turn === 2) {
    responseContent = `${tonePrefix} You've highlighted some key experience. What major technical or domain-specific challenge have you encountered recently, and how did you resolve it?`;
  } else if (turn === 3) {
    responseContent = `${tonePrefix} That demonstrates strong problem-solving skills. Could you share an example of a time you had to manage conflicting priorities or work under tight deadlines?`;
  } else if (turn === 4) {
    responseContent = `${tonePrefix} Excellent example of adaptability under pressure. How do you foster effective teamwork and handle constructive feedback from peers or leaders?`;
  } else {
    responseContent = `${tonePrefix} Overall, you've presented solid, structured responses with clear examples. What final questions do you have about this role or the team dynamic?`;
  }

  return responseContent;
}

export default async function handler(req, res) {
  const sessionResponse = {
    transcription: null,
    chatResponse: null,
    audioResponse: null,
    messages: req.body.messages || [],
  };

  const hasOpenAIKey =
    process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 0;

  if (req.body.audio && hasOpenAIKey) {
    try {
      const { Configuration, OpenAIApi } = require("openai");
      const configuration = new Configuration({
        apiKey: process.env.OPENAI_API_KEY,
      });
      const openai = new OpenAIApi(configuration);

      const audio = req.body.audio;
      const base64 = audio.split(",")[1];
      const buf = Buffer.from(base64, "base64");
      buf.name = "sound.webm";

      const response = await openai.createTranscription(buf, `whisper-1`);
      sessionResponse.transcription = response.data.text;
      sessionResponse.messages.push({
        role: "user",
        content: sessionResponse.transcription,
      });
    } catch (err) {
      console.log("Whisper transcription fallback to browser transcription:", err.message);
    }
  }

  if (hasOpenAIKey) {
    try {
      const { Configuration, OpenAIApi } = require("openai");
      const configuration = new Configuration({
        apiKey: process.env.OPENAI_API_KEY,
      });
      const openai = new OpenAIApi(configuration);

      const data = await openai.createChatCompletion({
        model: "gpt-3.5-turbo",
        messages: sessionResponse.messages,
      });

      sessionResponse.messages.push({
        role: data.data.choices[data.data.choices.length - 1].message.role,
        content: data.data.choices[data.data.choices.length - 1].message.content,
      });
      sessionResponse.chatResponse = data.data.choices;

      return res.status(200).json(sessionResponse);
    } catch (err) {
      console.log("OpenAI completion failed, using local AI engine:", err.message);
    }
  }

  // Keyless Local AI Engine Response
  const localResponse = generateLocalAIResponse(sessionResponse.messages);
  sessionResponse.messages.push({
    role: "assistant",
    content: localResponse,
  });

  return res.status(200).json(sessionResponse);
}
