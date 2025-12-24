import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { aiService } from '../services/ai';

export default function QuizScreen() {
    const [inputText, setInputText] = useState('');
    const [quiz, setQuiz] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [showResult, setShowResult] = useState(false);

    const handleGenerateQuiz = async () => {
        if (!inputText.trim()) {
            Alert.alert('Error', 'Please enter some text to generate a quiz from.');
            return;
        }

        setLoading(true);
        setQuiz([]);
        setShowResult(false);

        try {
            const result = await aiService.generateQuiz(inputText);
            // Clean up markdown block if present
            const cleanedResult = result.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsedQuiz = JSON.parse(cleanedResult);

            // Handle if it returns an object wrapper or direct array
            if (Array.isArray(parsedQuiz)) {
                setQuiz(parsedQuiz);
            } else if (parsedQuiz.questions && Array.isArray(parsedQuiz.questions)) {
                setQuiz(parsedQuiz.questions);
            } else {
                // Fallback or error
                Alert.alert('Error', 'Unexpected quiz format from AI.');
            }
        } catch (error: any) {
            console.log(error);
            Alert.alert('Error', 'Failed to generate quiz.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>AI Quiz Creator</Text>

            <TextInput
                style={styles.input}
                placeholder="Paste notes content here..."
                multiline
                numberOfLines={6}
                value={inputText}
                onChangeText={setInputText}
            />

            <TouchableOpacity style={styles.button} onPress={handleGenerateQuiz} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Generate Quiz</Text>}
            </TouchableOpacity>

            {quiz.length > 0 && (
                <View style={styles.resultContainer}>
                    <Text style={styles.resultTitle}>Generated Quiz ({quiz.length} Questions)</Text>
                    {quiz.map((q, index) => (
                        <View key={index} style={styles.questionContainer}>
                            <Text style={styles.questionText}>{index + 1}. {q.question}</Text>
                            {q.options && q.options.map((opt: string, i: number) => (
                                <Text key={i} style={[styles.optionText, i === q.correctAnswer && styles.correctOption]}>
                                    - {opt}
                                </Text>
                            ))}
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
        backgroundColor: '#5856D6',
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
        paddingBottom: 40
    },
    resultTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 15,
    },
    questionContainer: {
        marginBottom: 20,
        padding: 15,
        backgroundColor: '#f9f9f9',
        borderRadius: 8
    },
    questionText: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 10
    },
    optionText: {
        fontSize: 14,
        marginLeft: 10,
        marginBottom: 5
    },
    correctOption: {
        color: 'green',
        fontWeight: 'bold'
    }
});
