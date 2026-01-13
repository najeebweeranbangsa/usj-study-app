import { Platform } from 'react-native';
import * as Device from 'expo-device';
const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';


if (!API_KEY) {
    console.error('ERROR: EXPO_PUBLIC_GEMINI_API_KEY is missing or empty in .env');
} else {
    // console.log('DEBUG: API Key loaded'); // Keep logs minimal
}

// Fallback models (in order of preference)
const MODELS = [
    'google/gemini-2.0-flash-001',
    'meta-llama/llama-3.2-11b-vision-instruct:free', // Often free/cheap on OpenRouter
    'qwen/qwen-2-vl-72b-instruct',
];

const callOpenRouter = async (messages: any[], modelOverride?: string | string[]) => {
    // Try each model in sequence
    const modelsToTry = Array.isArray(modelOverride)
        ? modelOverride
        : modelOverride
            ? [modelOverride]
            : MODELS;

    for (const model of modelsToTry) {
        try {
            console.log(`DEBUG: Attempting model: ${model}`);
            console.log('DEBUG: Headers Auth:', `Bearer ${API_KEY}`.substring(0, 20) + '...');

            const response = await fetch(OPENROUTER_URL, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${API_KEY}`,
                    'Content-Type': 'application/json',
                    'User-Agent': 'USJStudyApp/1.0',
                    'Origin': 'http://localhost',
                },
                body: JSON.stringify({
                    model: model,
                    messages: messages,
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                // If it's a 4xx error (client side / auth / model issues), we might want to try the next model
                // unless it's strictly an Auth error (401) which *imples* bad key, but here 401 was false-positive for Google models.
                console.warn(`WARNING: Model ${model} failed with ${response.status}: ${errorText}`);

                // If this was the last model, throw the error
                if (model === modelsToTry[modelsToTry.length - 1]) {
                    throw new Error(`OpenRouter API Error (${model}): ${response.status} - ${errorText}`);
                }
                // Otherwise continue to next model
                continue;
            }

            const data = await response.json();
            if (!data.choices || !data.choices[0] || !data.choices[0].message) {
                throw new Error(`Invalid response format from ${model}`);
            }
            return data.choices[0].message.content;

        } catch (error) {
            console.error(`Error calling OpenRouter with ${model}:`, error);
            // If this was the last model or specific override, throw
            if (model === modelsToTry[modelsToTry[modelsToTry.length - 1] === modelOverride ? 0 : modelsToTry.length - 1]) { // Corrected logic for modelOverride
                throw error;
            }
        }
    }
    throw new Error('All models failed');
};

export const aiService = {
    async generateSummary(text: string): Promise<string> {
        const messages = [
            { role: 'system', content: 'You are a helpful study assistant.' },
            { role: 'user', content: `Please provide a concise and clear summary of the following text:\n\n${text}` }
        ];
        return await callOpenRouter(messages);
    },

    async simplifyConcept(text: string): Promise<string> {
        const messages = [
            { role: 'system', content: 'You are a helpful study assistant.' },
            { role: 'user', content: `Explain the following concept or text in simple, easy-to-understand language (ELI5):\n\n${text}` }
        ];
        return await callOpenRouter(messages);
    },

    async generateQuiz(text: string, config: { type: 'mcq' | 'essay', count: number } = { type: 'mcq', count: 5 }): Promise<string> {
        const { type, count } = config;
        const messages = [
            { role: 'system', content: 'You are a helpful study assistant. Return only valid JSON.' },
        ];

        let prompt = '';
        if (type === 'essay') {
            prompt = `Create a short answer/essay quiz with ${count} questions based on the text. Return a strictly formatted JSON object with a single key 'questions' containing an array of objects. Each object must have 'question', 'answer' (the model answer), and 'topic' (short string category/topic). JSON only:\n\n${text}`;
        } else {
            prompt = `Create a multiple choice quiz with ${count} questions based on the text. Return a strictly formatted JSON object with a single key 'questions' containing an array of objects. Each object must have 'question', 'options' (array of strings), 'correctAnswer' (integer index starting at 0), and 'topic' (short string category/topic). JSON only:\n\n${text}`;
        }

        messages.push({ role: 'user', content: prompt });

        // Clean up markdown block if present
        const result = await callOpenRouter(messages);
        return result.replace(/```json/g, '').replace(/```/g, '').trim();
    },

    async generateStudyGuide(topics: string[], contextText: string): Promise<string> {
        const messages = [
            { role: 'system', content: 'You are a helpful tutor. Create a highly structured weekly study plan.' },
            { role: 'user', content: `The student is struggling with the following topics: ${topics.join(', ')}. \n\nDirectly address the student and say: "You should focus and study on these areas you are weak". \n\nThen, based on the content below, provide a structured weekly study plan (Day 1 to Day 7) specifically focusing on these weak areas to help them improve.\n\nContext:\n${contextText.slice(0, 3000)}...` }
        ];
        return await callOpenRouter(messages);
    },

    async generateFlashcards(text: string): Promise<string> {
        const messages = [
            { role: 'system', content: 'You are a helpful study assistant. Return only JSON.' },
            { role: 'user', content: `Create a set of flashcards (question and answer) based on the following text. Return the result in JSON format with 'front' and 'back' fields for each card. Do not include markdown formatting (like \`\`\`json) in the response, just the raw JSON string:\n\n${text}` }
        ];
        // Clean up markdown block if present
        const result = await callOpenRouter(messages);
        return result.replace(/```json/g, '').replace(/```/g, '').trim();
    },

    async extractTextFromPdf(base64Data: string, mimeType: string = 'application/pdf'): Promise<string> {
        // Sanitize base64 data (remove newlines/spaces)
        const cleanBase64 = base64Data.replace(/[\r\n\s]+/g, '');

        const messages = [
            { role: 'system', content: 'You are a helpful assistant.' },
            {
                role: 'user',
                content: [
                    { type: 'text', text: 'Please extract all the text from this document verbatim. Do not summarize it, just provide the full text content.' },
                    {
                        type: 'image_url',
                        image_url: {
                            url: `data:${mimeType};base64,${cleanBase64}`
                        }
                    }
                ]
            }
        ];

        const VISION_MODELS = [
            'google/gemini-2.0-flash-001',
            'meta-llama/llama-3.2-11b-vision-instruct',
            'qwen/qwen-2-vl-72b-instruct',
        ];

        return await callOpenRouter(messages, VISION_MODELS);
    },

    async summarizeWithOllama(text: string, onProgress?: (chunk: string) => void): Promise<string> {
        return new Promise((resolve, reject) => {
            console.log('DEBUG: Sending text to Ollama (gemma3) with streaming...');

            // Determine URL based on platform and device type
            let OLLAMA_URL = 'http://localhost:11434/api/generate';

            if (Platform.OS === 'android') {
                OLLAMA_URL = Device.isDevice
                    ? 'http://10.33.8.116:11434/api/generate'
                    : 'http://10.0.2.2:11434/api/generate';
            } else if (Platform.OS === 'ios' && Device.isDevice) {
                OLLAMA_URL = 'http://10.33.8.116:11434/api/generate';
            }

            const xhr = new XMLHttpRequest();
            xhr.open('POST', OLLAMA_URL);
            xhr.setRequestHeader('Content-Type', 'application/json');

            let seenBytes = 0;

            xhr.onreadystatechange = () => {
                if (xhr.readyState === 3 || xhr.readyState === 4) {
                    const newData = xhr.responseText.substring(seenBytes);

                    // Allow parsing incomplete chunks if possible, or just split by newline
                    const lines = newData.split('\n');

                    // Processing all complete lines (except maybe the last one if incomplete? 
                    // Ollama sends one JSON object per line. 
                    // For simplicity in this basic stream, we'll try to process what we can.)

                    // Note: In robust implementation we'd handle partial lines. 
                    // Here we'll just try to parse complete JSON objects.

                    for (const line of lines) {
                        if (!line.trim()) continue;
                        try {
                            const json = JSON.parse(line);
                            if (json.response && onProgress) {
                                onProgress(json.response);
                            }
                            if (json.done) {
                                // Done
                            }
                        } catch (e) {
                            // Partial JSON, wait for more data
                            // console.log('Partial chunk:', line); 
                        }
                    }
                    seenBytes = xhr.responseText.length;
                }

                if (xhr.readyState === 4) {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        try {
                            // Final resolve (construct full text if needed, but onProgress handled it)
                            resolve('Stream complete');
                        } catch (e) {
                            reject(e);
                        }
                    } else {
                        reject(new Error(`Ollama Error: ${xhr.status} ${xhr.responseText}`));
                    }
                }
            };

            xhr.onerror = () => {
                reject(new Error('Network request failed'));
            };

            xhr.send(JSON.stringify({
                model: 'gemma3',
                prompt: `Summarize the following text concisely. Do NOT use markdown. Just plain text:\n\n${text}`,
                stream: true
            }));
        });
    }
};
