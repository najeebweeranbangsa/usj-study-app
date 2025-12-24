import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { aiService } from '../services/ai';

export default function FlashcardScreen() {
    const [inputText, setInputText] = useState('');
    const [flashcards, setFlashcards] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    const handleGenerateFlashcards = async () => {
        if (!inputText.trim()) {
            Alert.alert('Error', 'Please enter some text.');
            return;
        }

        setLoading(true);
        setFlashcards([]);

        try {
            const result = await aiService.generateFlashcards(inputText);
            const cleanedResult = result.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsedCards = JSON.parse(cleanedResult);

            if (Array.isArray(parsedCards)) {
                setFlashcards(parsedCards);
            } else if (parsedCards.flashcards && Array.isArray(parsedCards.flashcards)) {
                setFlashcards(parsedCards.flashcards);
            } else {
                Alert.alert('Error', 'Unexpected flashcard format.');
            }
        } catch (error: any) {
            console.log(error);
            Alert.alert('Error', 'Failed to generate flashcards.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>AI Flashcards</Text>

            <TextInput
                style={styles.input}
                placeholder="Paste content to creating flashcards from..."
                multiline
                numberOfLines={6}
                value={inputText}
                onChangeText={setInputText}
            />

            <TouchableOpacity style={styles.button} onPress={handleGenerateFlashcards} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Generate Flashcards</Text>}
            </TouchableOpacity>

            {flashcards.length > 0 && (
                <View style={styles.resultContainer}>
                    <Text style={styles.resultTitle}>Generated Cards ({flashcards.length})</Text>
                    {flashcards.map((card, index) => (
                        <View key={index} style={styles.card}>
                            <Text style={styles.cardLabel}>Front:</Text>
                            <Text style={styles.cardText}>{card.front || card.question}</Text>
                            <View style={styles.divider} />
                            <Text style={styles.cardLabel}>Back:</Text>
                            <Text style={styles.cardText}>{card.back || card.answer}</Text>
                        </View>
                    ))}
                </View>
            )}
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
        backgroundColor: '#34C759',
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
        paddingBottom: 30
    },
    resultTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 15,
    },
    card: {
        backgroundColor: '#f0f0f0',
        padding: 20,
        borderRadius: 10,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#e0e0e0'
    },
    cardLabel: {
        fontWeight: 'bold',
        color: '#666',
        marginBottom: 5,
        fontSize: 12,
        textTransform: 'uppercase'
    },
    cardText: {
        fontSize: 16,
        marginBottom: 5
    },
    divider: {
        height: 1,
        backgroundColor: '#ccc',
        marginVertical: 10
    }
});
