import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { Worker } from "bullmq"
import { CharacterTextSplitter } from "@langchain/textsplitters";
import fs from "fs";
import dotenv from "dotenv"

import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { TaskType } from "@google/generative-ai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { Document } from "@langchain/core/documents";

dotenv.config();

const apiKey = process.env.GOOGLE_API_KEY;

const worker = new Worker("file-upload-queue",
    async (job) => {
        const data = JSON.parse(job.data);
        const path = data.path;

        console.log(`Processing job ${job.id}: PDF at path ${path}`);

        if (!fs.existsSync(path)) {
            throw new Error(`File not found at path: ${path}`);
        }

        const loader = new PDFLoader(path);
        const docs = await loader.load();

        if (docs.length === 0) {
            console.warn("PDF loader returned no documents.");
            return;
        }

        console.log("Splitting text into chunks...");
        const textSplitter = new CharacterTextSplitter({
            chunkSize: 300,
            chunkOverlap: 50,
        });

        const combinedText = docs.map(doc => doc.pageContent).join('\n\n');
        const texts = await textSplitter.splitText(combinedText);

        console.log(`Split text into ${texts.length} chunks.`);

        if (texts.length === 0) {
            console.warn("Text splitter produced no text chunks.");
            return;
        }

        console.log("Initializing embedding model...");

        if (!apiKey) {
            console.log("API Key is required")
            return;
        }

        const embeddings = new GoogleGenerativeAIEmbeddings({
            apiKey: apiKey,
            model: "text-embedding-004",
            taskType: TaskType.RETRIEVAL_DOCUMENT,
            title: data.title || "Uploaded Document",
        });

        console.log("Generating embeddings for text chunks...");
        const vectors = await embeddings.embedDocuments(texts);

        if (!vectors) {
            console.error("Failed to generate embeddings: undefined returned");
            return;
        }

        console.log("\n✅ Embeddings Generated Successfully!");
        console.log(`Generated ${vectors.length} vectors.`);

        console.log("Storing documents and embeddings in Qdrant...");

        const documents = texts.map(content => new Document({
            pageContent: content,
            metadata: {
                source: path,
                title: data.title || "Uploaded Document",
            },
        }));

        console.log(documents);

        await QdrantVectorStore.fromDocuments(
            documents,
            embeddings,
            {
                url: "http://localhost:6333",
                collectionName: "pdf-docs",
            }
        )

        console.log(`Job ${job.id} completed.`);

    },
    {
        connection: {
            host: "localhost",
            port: 6379
        }
    }
);