import { GoogleGenerativeAI } from '@google/generative-ai';
import { AICategory } from '../types.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export async function categorizeEmail(subject: string, body: string): Promise<AICategory> {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-1.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            category: {
              type: 'string',
              enum: ['Interested', 'Meeting Booked', 'Not Interested', 'Spam', 'Out of Office']
            },
            confidence: {
              type: 'number',
              minimum: 0,
              maximum: 1
            }
          },
          required: ['category', 'confidence']
        }
      }
    });

    const prompt = `
You are an expert email classifier for a business outreach system. Analyze the following email and categorize it into one of these categories:

- **Interested**: The recipient shows genuine interest in the product/service, asks questions, requests more information, or expresses willingness to engage
- **Meeting Booked**: The recipient has scheduled a meeting, call, or demo
- **Not Interested**: The recipient explicitly declines, says they're not interested, or asks to be removed from the list
- **Spam**: Automated responses, promotional emails, or clearly irrelevant content
- **Out of Office**: Automated out-of-office replies, vacation notices, or unavailability messages

Email Subject: ${subject}
Email Body: ${body.substring(0, 2000)}${body.length > 2000 ? '...' : ''}

Return your classification as JSON with the category and your confidence level (0-1).
`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    const parsed = JSON.parse(text);
    return parsed.category as AICategory;
  } catch (error) {
    console.error('AI categorization error:', error);
    return 'Uncategorized';
  }
}
