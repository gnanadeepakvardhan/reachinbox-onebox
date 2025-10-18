import { GoogleGenerativeAI } from '@google/generative-ai';
import { QdrantClient } from 'qdrant-client';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const qdrantClient = new QdrantClient({
  url: process.env.QDRANT_URL || 'http://localhost:6333'
});

const COLLECTION_NAME = 'outreach_data';

export async function initializeVectorStore(): Promise<void> {
  try {
    // Check if collection exists
    const collections = await qdrantClient.getCollections();
    const collectionExists = collections.collections.some(c => c.name === COLLECTION_NAME);
    
    if (!collectionExists) {
      // Create collection
      await qdrantClient.createCollection(COLLECTION_NAME, {
        vectors: { size: 768, distance: 'Cosine' } // Gemini embedding size
      });
      
      // Populate with outreach data
      await populateOutreachData();
    }
  } catch (error) {
    console.error('Failed to initialize vector store:', error);
  }
}

async function populateOutreachData(): Promise<void> {
  try {
    const outreachData = JSON.parse(process.env.OUTREACH_DATA_JSON || '[]');
    
    for (let i = 0; i < outreachData.length; i++) {
      const text = outreachData[i];
      
      // Generate embedding
      const embedding = await generateEmbedding(text);
      
      // Store in Qdrant
      await qdrantClient.upsert(COLLECTION_NAME, {
        wait: true,
        points: [
          {
            id: i + 1,
            vector: embedding,
            payload: { text, index: i }
          }
        ]
      });
    }
    
    console.log(`Initialized vector store with ${outreachData.length} outreach data points`);
  } catch (error) {
    console.error('Failed to populate outreach data:', error);
  }
}

async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const result = await genAI.embedContent(text);
    return result.embedding.values;
  } catch (error) {
    console.error('Failed to generate embedding:', error);
    return [];
  }
}

export async function suggestReply(emailSubject: string, emailBody: string): Promise<string> {
  try {
    // Generate embedding for the incoming email
    const queryEmbedding = await generateEmbedding(`${emailSubject}\n\n${emailBody}`);
    
    if (queryEmbedding.length === 0) {
      return 'Unable to generate reply suggestion due to embedding error.';
    }
    
    // Search for relevant context
    const searchResult = await qdrantClient.search(COLLECTION_NAME, {
      vector: queryEmbedding,
      limit: 3,
      with_payload: true
    });
    
    // Extract context from search results
    const context = searchResult.map(result => result.payload?.text).filter(Boolean).join('\n\n');
    
    if (!context) {
      return 'No relevant context found for generating a reply suggestion.';
    }
    
    // Generate reply using RAG
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    
    const prompt = `
You are a professional email assistant. Based on the provided context and the incoming email, draft a helpful and relevant reply.

Context (Product/Outreach Information):
${context}

Incoming Email:
Subject: ${emailSubject}
Body: ${emailBody}

Instructions:
1. Write a professional, helpful reply
2. Use the context information appropriately 
3. Be concise but informative
4. Maintain a friendly and professional tone
5. If the context contains meeting links or specific information, include them when relevant

Reply:`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    
    return response.text().trim();
  } catch (error) {
    console.error('Failed to generate reply suggestion:', error);
    return 'Error generating reply suggestion. Please try again.';
  }
}
