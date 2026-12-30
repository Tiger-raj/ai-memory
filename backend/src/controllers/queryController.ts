import { withGeminiFallback } from "./geminiFallback";
import { Collection } from "../models/Collection";
import { Request, Response } from "express";
import { Pinecone } from "@pinecone-database/pinecone";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Content } from "../models/Content";
import { User } from "../models/User";
import { querySchema } from "../utils/validationSchemas";

// Initialize Pinecone
const pc = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY!,
});

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// Fix: Using URL components as strings, let's extract them to prevent confusion
const PINECONE_INDEX_NAME = process.env.PINECONE_INDEX_NAME || "";
const PINECONE_HOST = process.env.PINECONE_HOST || "";

export const handleQuery = async (req: Request, res: Response) => {
  try {
    // Validate input using Zod
    const validatedData = querySchema.parse(req.body);
    const { query } = validatedData;

    // Get user to extract username for namespace
    const user = await User.findById(req.userId);
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // Search in Pinecone - Using extracted variables instead of inline
    const namespace = pc.index(PINECONE_INDEX_NAME, PINECONE_HOST).namespace(user.username);

    const collection = validatedData.collectionId ? await Collection.findOne({ _id: validatedData.collectionId, userId: req.userId }).lean() : null;
    if (validatedData.collectionId && !collection) {
      res.sendStatus(404);
      return;
    }
    const filter = { userId: req.userId, ...(collection && { _id: { $in: collection.itemIds } }) };
    const notes = await Content.find({ ...filter, description: { $regex: /\S/ } })
      .select("title description")
      .lean();
    const terms = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    let rankedIds: string[] = [];
    if (notes.length > 8) {
      try {
        const hits = await namespace.searchRecords({ query: { inputs: { text: query }, topK: 16 }, fields: ["category"] });
        rankedIds = hits.result.hits.map((hit) => hit._id);
      } catch {
        console.warn("Semantic search unavailable; using saved note text.");
      }
    }
    const sources = notes
      .map((note) => {
        const text = note.description || "";
        const id = note._id.toString();
        const words = (note.title + " " + text).toLowerCase();
        const rank = rankedIds.indexOf(id);
        const score = terms.filter((term) => words.includes(term)).length + (rank < 0 ? 0 : 1 / (rank + 1));
        return { id, title: note.title, text, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map(({ id, title, text }) => ({ id, title, text }));
    if (!sources.length) {
      res.status(404).json({ error: "No relevant content found", message: "No current documents matched your query." });
      return;
    }
    const context = JSON.stringify(sources.map(({ title, text }, i) => ({ source: i + 1, title, text })));

    // Generate response using Gemini AI
    try {
      const prompt = `You are an intelligent assistant helping users understand and extract insights from their personal digital memory collection. Your role is to provide helpful, accurate, and contextual responses based on their saved content.

INSTRUCTIONS:
- Analyze the provided context from the user's saved documents
- Answer the query using only the supplied excerpts. Cite supporting excerpts by number, for example [1]
- Provide comprehensive yet concise responses (100-150 words)
- Use a conversational, helpful tone
- Format responses in clear, readable paragraphs without headings or bullet points
- Avoid markdown formatting, asterisks, or bold text
- If context is limited or missing, say what the saved excerpts do not establish

CONTEXT FROM USER'S MEMORY:
${context}

USER QUERY: ${query}

Please provide a thoughtful response that helps the user understand the topic based on their saved content and relevant knowledge.`;

      const result = await withGeminiFallback((model) => genAI.getGenerativeModel({ model }).generateContent(prompt, { timeout: 10000 }), process.env.GEMINI_MODEL);
      const aiResponse = result.response.text();

      res.status(200).json({
        message: "Query processed successfully",
        response: aiResponse,
        query: query,
        sources,
        sourceCount: sources.length,
      });
    } catch (geminiError) {
      console.error("❌ Gemini AI operation failed:", geminiError);
      res.status(200).json({
        query,
        sources,
        sourceCount: sources.length,
        generated: false,
        response: "AI generation is temporarily unavailable. Expand the retrieved notes below to read the source material.",
      });
      return;
    }
  } catch (error: any) {
    // Handle Zod validation errors
    if (error.name === "ZodError") {
      const firstError = error.errors[0];
      res.status(400).json({
        error: "Validation failed",
        message: firstError.message,
        field: firstError.path[0],
      });
      return;
    }

    console.error("Query handling error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
