import { Router } from "express";
import dotenv from "dotenv"
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { TaskType } from "@google/generative-ai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";


const router: Router = Router();

dotenv.config();

router.post("/", async (req, res) => {

    const { userQuery } = req.body;

    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
        throw new Error("GOOGLE_API_KEY is not set in the .env file.");
    }

    console.log("1. Initializing models and Qdrant connection...");

    const embeddings = new GoogleGenerativeAIEmbeddings({
        apiKey,
        model: "text-embedding-004",
        taskType: TaskType.RETRIEVAL_QUERY,
    });

    const vectorStore = await QdrantVectorStore.fromExistingCollection(
        embeddings,
        {
            url: "http://localhost:6333",
            collectionName: "pdf-docs", // Use the same collection name as in the worker
        }
    );

    console.log("2. Creating a retriever...");

    const retriever = vectorStore.asRetriever(4);

    const retrievedDocs = await retriever._getRelevantDocuments(userQuery);

    const context = retrievedDocs.map(doc => doc.pageContent).join("\n\n---\n\n");

    const chatModel = new ChatGoogleGenerativeAI({
        apiKey,
        model: "gemini-2.0-flash",
        maxOutputTokens: 2048,
    });

    const prompt = `
        You are an AI assistant. Answer the user's question using ONLY the context below.
        If the context doesn't contain the answer, say "I don't have enough information to answer."

        Include ALL relevant information from context, not just projects. Format your response clearly.

        Context:
        ${context}

        User question: ${userQuery}
    `;

    console.log("5. Invoking the chat model directly...");
    const result = await chatModel.invoke(prompt);

    const answer = result.content;

    console.log(answer);
    console.log("6. Sending the response.");

    res.json({
        answer,
        // context: retrievedDocs,
    });

})

export default router;