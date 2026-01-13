import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Linking } from 'react-native';
import { aiService } from '../services/ai';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';

import { useRoute, RouteProp } from '@react-navigation/native';
import * as FileSystem from 'expo-file-system/legacy';

type ParamList = {
    Summary: {
        fileUrl?: string;
        fileName?: string;
    };
};

export default function SummaryScreen() {
    const navigation = useNavigation();
    const route = useRoute<RouteProp<ParamList, 'Summary'>>();
    const { fileUrl, fileName } = route.params || {};

    const [inputText, setInputText] = useState('');
    const [summary, setSummary] = useState('');
    const [ollamaSummary, setOllamaSummary] = useState('');
    const [loading, setLoading] = useState(false);
    const [ollamaLoading, setOllamaLoading] = useState(false);

    // Initial check - load saved summary if exists
    useEffect(() => {
        if (fileName) {
            const cleanName = fileName.replace(/^\d+_/, '');
            navigation.setOptions({ title: `${cleanName} Summary` });

            const loadSavedSummary = async () => {
                try {
                    const saved = await AsyncStorage.getItem(`summary_${fileName}`);
                    if (saved) {
                        setOllamaSummary(saved);
                    }
                } catch (error) {
                    console.log('Error loading saved summary:', error);
                }
            };
            loadSavedSummary();
        }
    }, [fileName, navigation]);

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

            {fileName && (
                <View style={styles.fileBadge}>
                    <Text style={styles.fileBadgeText}>File: {fileName.replace(/^\d+_/, '')}</Text>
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

            <View style={styles.buttonRow}>
                {fileUrl && (
                    <TouchableOpacity
                        style={[styles.button, styles.viewBtn]}
                        onPress={() => Linking.openURL(fileUrl)}
                    >
                        <Feather name="eye" size={20} color="#5B50F6" />
                        <Text style={styles.viewBtnText}>View</Text>
                    </TouchableOpacity>
                )}

                <TouchableOpacity
                    style={[styles.button, fileUrl ? { flex: 2 } : { width: '100%' }]}
                    onPress={handleGenerateSummary}
                    disabled={loading || ollamaLoading}
                >
                    {loading || ollamaLoading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={styles.buttonText}>
                            {fileUrl ? (ollamaSummary ? 'Refresh' : 'Summarize') : 'Summarize Text'}
                        </Text>
                    )}
                </TouchableOpacity>
            </View>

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
                        {fileUrl ? `${fileName.replace(/^\d+_/, '')} Summary` : '✨ AI Summary (Local Gemma 3):'}
                    </Text>
                    <Text style={styles.resultText}>{ollamaSummary}</Text>
                </View>
            ) : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 24,
        backgroundColor: '#F8F9FE',
        flexGrow: 1,
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 20,
        fontSize: 16,
        minHeight: 180,
        marginBottom: 24,
        textAlignVertical: 'top',
        color: '#1A1A1A',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.03,
        shadowRadius: 10,
        elevation: 2,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    button: {
        backgroundColor: '#5B50F6',
        paddingVertical: 18,
        borderRadius: 18,
        alignItems: 'center',
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
    },
    buttonText: {
        color: '#fff',
        fontSize: 17,
        fontWeight: 'bold',
    },
    resultContainer: {
        marginTop: 32,
        padding: 28,
        backgroundColor: '#FFFFFF',
        borderRadius: 32,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 6,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    resultTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 16,
        textAlign: 'center',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    resultText: {
        fontSize: 16,
        lineHeight: 28,
        color: '#1A1A1A',
    },
    fileBadge: {
        backgroundColor: '#F4F3FF',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 12,
        marginBottom: 24,
        alignSelf: 'flex-start',
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    fileBadgeText: {
        color: '#5B50F6',
        fontWeight: 'bold',
        fontSize: 13,
    },
    buttonRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 24,
    },
    viewBtn: {
        backgroundColor: '#F4F3FF',
        flex: 1,
        marginRight: 12,
        flexDirection: 'row',
        shadowColor: 'transparent',
        elevation: 0,
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    viewBtnText: {
        color: '#5B50F6',
        fontWeight: 'bold',
        marginLeft: 8,
        fontSize: 16,
    },
});
