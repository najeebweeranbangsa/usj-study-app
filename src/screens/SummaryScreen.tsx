import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { aiService } from '../services/ai';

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
    const [loading, setLoading] = useState(false);

    // Initial check - if fileUrl exists, auto-generate (optional, or wait for user click)
    // For now, let's pre-fill the name and let user click generate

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

                const result = await aiService.generateSummaryFromPdf(base64);
                setSummary(result);

            } else {
                // Handle Text Input
                if (!inputText.trim()) {
                    Alert.alert('Error', 'Please enter some text to summarize.');
                    setLoading(false);
                    return;
                }
                const result = await aiService.generateSummary(inputText);
                setSummary(result);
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
            <Text style={styles.title}>AI Summary Generator</Text>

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

            <TouchableOpacity style={styles.button} onPress={handleGenerateSummary} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>
                    {fileUrl ? 'Generate PDF Summary' : 'Generate Summary'}
                </Text>}
            </TouchableOpacity>

            {summary ? (
                <View style={styles.resultContainer}>
                    <Text style={styles.resultTitle}>Summary:</Text>
                    <Text style={styles.resultText}>{summary}</Text>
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
