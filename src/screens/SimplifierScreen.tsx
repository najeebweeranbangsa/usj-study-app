import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { aiService } from '../services/ai';

export default function SimplifierScreen() {
    const [inputText, setInputText] = useState('');
    const [simplifiedText, setSimplifiedText] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSimplify = async () => {
        if (!inputText.trim()) {
            Alert.alert('Error', 'Please enter some text to simplify.');
            return;
        }

        setLoading(true);
        try {
            const result = await aiService.simplifyConcept(inputText);
            setSimplifiedText(result);
        } catch (error: any) {
            Alert.alert('Error', 'Failed to simplify text.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>Concept Simplifier (ELI5)</Text>

            <TextInput
                style={styles.input}
                placeholder="Enter complex text or concept here..."
                multiline
                numberOfLines={6}
                value={inputText}
                onChangeText={setInputText}
            />

            <TouchableOpacity style={styles.button} onPress={handleSimplify} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Simplify</Text>}
            </TouchableOpacity>

            {simplifiedText ? (
                <View style={styles.resultContainer}>
                    <Text style={styles.resultTitle}>Simplified Explanation:</Text>
                    <Text style={styles.resultText}>{simplifiedText}</Text>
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
        backgroundColor: '#FF9500',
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
