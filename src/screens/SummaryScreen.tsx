import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { aiService } from '../services/ai';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useRoute, RouteProp } from '@react-navigation/native';
import * as FileSystem from 'expo-file-system/legacy';

type ParamList = {
    Summary: {
        fileUrl?: string;
        fileName?: string;
    };
};

export default function SummaryScreen() {
    const route = useRoute<RouteProp<ParamList, 'Summary'>>();
    const { fileUrl, fileName } = route.params || {};

    const [inputText, setInputText] = useState('');
    const [summary, setSummary] = useState('');
    const [ollamaSummary, setOllamaSummary] = useState('');
    const [loading, setLoading] = useState(false);
    const [ollamaLoading, setOllamaLoading] = useState(false);

    // Initial check - load saved summary if exists
    useEffect(() => {
        const loadSavedSummary = async () => {
            if (fileName) {
                try {
                    const saved = await AsyncStorage.getItem(`summary_${fileName}`);
                    if (saved) {
                        setOllamaSummary(saved);
                    }
                } catch (error) {
                    console.log('Error loading saved summary:', error);
                }
            }
        };
        loadSavedSummary();
    }, [fileName]);

    const handleGenerateSummary = async () => {
        setLoading(true);
        try {
            if (fileUrl) {
                // Handle PDF/File URL
                console.log('Downloading file...', fileUrl);
                const fileUri = FileSystem.documentDirectory + (fileName || 'temp.pdf');
                const downloadRes = await FileSystem.downloadAsync(fileUrl, fileUri);

                if (downloadRes.status !== 200) {
                    throw new Error('Failed to download file');
                }

                const base64 = await FileSystem.readAsStringAsync(fileUri, {
                    encoding: FileSystem.EncodingType.Base64,
                });

                // 1. Extract Text
                const result = await aiService.extractTextFromPdf(base64);
                console.log('DEBUG: Extracted text length:', result.length);

                if (!result || result.trim().length === 0) {
                    Alert.alert('Warning', 'The AI extracted an empty text from this PDF.');
                } else {
                    setSummary(result); // We keep this state for logic, but we won't show it in UI for PDF

                    // 2. Auto-Summarize with Ollama
                    setOllamaLoading(true);
                    setOllamaSummary(''); // Reset
                    let fullSummary = '';
                    try {
                        await aiService.summarizeWithOllama(result, (chunk) => {
                            setOllamaSummary(prev => prev + chunk);
                            fullSummary += chunk;
                        });
                        // Save to storage
                        if (fileName && fullSummary) {
                            await AsyncStorage.setItem(`summary_${fileName}`, fullSummary);
                        }
                    } catch (err: any) {
                        Alert.alert('Ollama Error', 'Could not connect to local AI. Is "ollama serve" running?');
                    } finally {
                        setOllamaLoading(false);
                    }
                }

            } else {
                // Handle Text Input
                if (!inputText.trim()) {
                    Alert.alert('Error', 'Please enter some text to summarize.');
                    setLoading(false);
                    return;
                }
                const result = await aiService.generateSummary(inputText);
                setSummary(result);

                // Auto-Summarize with Ollama for Manual Input too
                setOllamaLoading(true);
                setOllamaSummary(''); // Reset
                try {
                    await aiService.summarizeWithOllama(inputText, (chunk) => {
                        setOllamaSummary(prev => prev + chunk);
                        setOllamaLoading(false); // Stop loading as soon as first chunk arrives to show text
                    });
                } catch (err: any) {
                    console.warn('Ollama manual summary failed:', err);
                } finally {
                    setOllamaLoading(false);
                }
            }
        } catch (error: any) {
            console.error('Full Error Object:', error);
            if (error.message) console.error('Error Message:', error.message);
            if (error.response) console.error('Error Response:', error.response);

            Alert.alert('Error', `Failed: ${error.message || 'Unknown error'}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>AI Tool</Text>

            {fileName && (
                <View style={styles.fileBadge}>
                    <Text style={styles.fileBadgeText}>File: {fileName}</Text>
                </View>
            )}

            {!fileUrl && (
                <TextInput
                    style={styles.input}
                    placeholder="Paste your notes here..."
                    multiline
                    numberOfLines={6}
                    value={inputText}
                    onChangeText={setInputText}
                />
            )}

            <TouchableOpacity style={styles.button} onPress={handleGenerateSummary} disabled={loading || ollamaLoading}>
                {loading || ollamaLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>
                    {fileUrl ? (ollamaSummary ? 'Refresh Summary' : 'Extract & Summarize PDF') : 'Summarize Text'}
                </Text>}
            </TouchableOpacity>

            {/* Only show extracted text if NOT a file URL (manual mode) */}
            {(summary && !fileUrl) ? (
                <View style={styles.resultContainer}>
                    <Text style={styles.resultTitle}>Summary:</Text>
                    <Text style={styles.resultText}>{summary}</Text>
                </View>
            ) : null}

            {ollamaLoading && !ollamaSummary && <ActivityIndicator style={{ marginTop: 20 }} size="large" color="#5B50F6" />}

            {ollamaSummary ? (
                <View style={[styles.resultContainer, { backgroundColor: '#E8F5E9', borderColor: '#4CAF50', borderWidth: 1 }]}>
                    <Text style={[styles.resultTitle, { color: '#2E7D32' }]}>
                        {fileUrl ? 'Summary of PDF' : '✨ AI Summary (Local Gemma 3):'}
                    </Text>
                    <Text style={styles.resultText}>{ollamaSummary}</Text>
                </View>
            ) : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 20,
        backgroundColor: '#fff',
        flexGrow: 1,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center',
    },
    input: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 15,
        fontSize: 16,
        minHeight: 150,
        marginBottom: 20,
        textAlignVertical: 'top',
    },
    button: {
        backgroundColor: '#007AFF',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    resultContainer: {
        marginTop: 30,
        padding: 15,
        backgroundColor: '#f9f9f9',
        borderRadius: 8,
    },
    resultTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    resultText: {
        fontSize: 16,
        lineHeight: 24,
        color: '#333',
    },
    fileBadge: {
        backgroundColor: '#F0F2F5',
        padding: 10,
        borderRadius: 8,
        marginBottom: 20,
        alignSelf: 'flex-start',
    },
    fileBadgeText: {
        color: '#5B50F6',
        fontWeight: '600',
    },
});
