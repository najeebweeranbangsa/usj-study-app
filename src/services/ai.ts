import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

export const aiService = {
    async generateSummary(text: string): Promise<string> {
        try {
            const prompt = `Please provide a concise and clear summary of the following text:\n\n${text}`;
            const result = await model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error('Error generating summary:', error);
            throw error;
        }
    },

    async simplifyConcept(text: string): Promise<string> {
        try {
            const prompt = `Explain the following concept or text in simple, easy-to-understand language (ELI5):\n\n${text}`;
            const result = await model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error('Error simplifying concept:', error);
            throw error;
        }
    },

    async generateQuiz(text: string): Promise<string> {
        try {
            const prompt = `Create a short quiz (5 multiple choice questions) based on the following text. Return the result in JSON format with 'question', 'options' (array), and 'correctAnswer' (index) for each item:\n\n${text}`;
            const result = await model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error('Error generating quiz:', error);
            throw error;
        }
    },

    async generateFlashcards(text: string): Promise<string> {
        try {
            const prompt = `Create a set of flashcards (question and answer) based on the following text. Return the result in JSON format with 'front' and 'back' fields for each card:\n\n${text}`;
            const result = await model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error('Error generating flashcards:', error);
            throw error;
        }
    }
};
