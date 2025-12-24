import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { aiService } from '../services/ai';

export default function SummaryScreen() {
    const [inputText, setInputText] = useState('');
    const [summary, setSummary] = useState('');
    const [loading, setLoading] = useState(false);

    const handleGenerateSummary = async () => {
        if (!inputText.trim()) {
            Alert.alert('Error', 'Please enter some text to summarize.');
            return;
        }

        setLoading(true);
        try {
            const result = await aiService.generateSummary(inputText);
            setSummary(result);
        } catch (error: any) {
            Alert.alert('Error', 'Failed to generate summary. Please check your API key and connection.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>AI Summary Generator</Text>

            <TextInput
                style={styles.input}
                placeholder="Paste your notes here..."
                multiline
                numberOfLines={6}
                value={inputText}
                onChangeText={setInputText}
            />

            <TouchableOpacity style={styles.button} onPress={handleGenerateSummary} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Generate Summary</Text>}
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
});
