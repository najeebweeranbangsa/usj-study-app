import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Modal, SafeAreaView } from 'react-native';
import { aiService } from '../services/ai';
import { useRoute, RouteProp, useNavigation } from '@react-navigation/native';
import * as FileSystem from 'expo-file-system/legacy';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';

type ParamList = {
    Quiz: {
        fileUrl?: string;
        fileName?: string;
    };
};

export default function QuizScreen() {
    const route = useRoute<RouteProp<ParamList, 'Quiz'>>();
    const { fileUrl, fileName } = route.params || {};
    const navigation = useNavigation();
    const { user } = useAuth();

    const [inputText, setInputText] = useState('');
    const [quiz, setQuiz] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [extracting, setExtracting] = useState(false);
    const [userAnswers, setUserAnswers] = useState<{ [key: number]: number }>({});
    const [submitted, setSubmitted] = useState(false);
    const [score, setScore] = useState(0);

    // Settings State
    const [showSettings, setShowSettings] = useState(false);
    const [config, setConfig] = useState<{ type: 'mcq' | 'essay', count: number }>({ type: 'mcq', count: 5 });
    const [revealedAnswers, setRevealedAnswers] = useState<{ [key: number]: boolean }>({});

    // Study Guide State
    const [sourceText, setSourceText] = useState('');
    const [weakTopics, setWeakTopics] = useState<string[]>([]);
    const [studyGuide, setStudyGuide] = useState('');
    const [guideLoading, setGuideLoading] = useState(false);

    useEffect(() => {
        if (fileUrl) {
            checkSavedQuiz();
        }
    }, [fileUrl]);

    const checkSavedQuiz = async () => {
        if (!fileName) {
            handleExtractAndGenerate();
            return;
        }

        try {
            const savedQuiz = await AsyncStorage.getItem(`quiz_${fileName}`);
            const savedConfig = await AsyncStorage.getItem(`quiz_config_${fileName}`);

            if (savedQuiz) {
                const parsed = JSON.parse(savedQuiz);
                setQuiz(parsed);
                if (savedConfig) {
                    setConfig(JSON.parse(savedConfig));
                }

                const savedSource = await AsyncStorage.getItem(`quiz_source_${fileName}`);
                if (savedSource) {
                    setSourceText(savedSource);
                } else if (fileUrl) {
                    // Self-healing: Extract text if missing for existing quiz
                    console.log('Restoring missing source text...');
                    const restoredText = await extractTextFromFile();
                    if (restoredText) {
                        setSourceText(restoredText);
                        await AsyncStorage.setItem(`quiz_source_${fileName}`, restoredText);
                    }
                }
            } else {
                handleExtractAndGenerate();
            }
        } catch (error) {
            console.log('Error checking saved quiz:', error);
            handleExtractAndGenerate();
        }
    };

    const extractTextFromFile = async (): Promise<string | null> => {
        if (!fileUrl) return null;
        try {
            console.log('Downloading file for text extraction...', fileUrl);
            const fileUri = FileSystem.documentDirectory + (fileName || 'quiz_temp.pdf');
            const downloadRes = await FileSystem.downloadAsync(fileUrl, fileUri);

            if (downloadRes.status !== 200) throw new Error('Failed to download file');

            const base64 = await FileSystem.readAsStringAsync(fileUri, {
                encoding: FileSystem.EncodingType.Base64,
            });

            const text = await aiService.extractTextFromPdf(base64);
            return text || null;

        } catch (error) {
            console.error('Extraction Error:', error);
            return null;
        }
    };

    const handleExtractAndGenerate = async () => {
        setExtracting(true);
        try {
            const text = await extractTextFromFile();
            if (!text || text.trim().length === 0) {
                Alert.alert('Error', 'Could not extract text from this document.');
                return;
            }
            // Auto generate quiz from text
            await generateQuizFromText(text);

        } catch (error: any) {
            console.error('Process Error:', error);
            Alert.alert('Error', 'Failed to process file.');
        } finally {
            setExtracting(false);
        }
    };

    const generateQuizFromText = async (text: string) => {
        setSourceText(text);
        setLoading(true);
        setQuiz([]);
        setWeakTopics([]);
        setStudyGuide('');
        setUserAnswers({});
        setSubmitted(false);
        setScore(0);
        setRevealedAnswers({});

        try {
            const result = await aiService.generateQuiz(text, config);
            const cleanedResult = result.replace(/```json/g, '').replace(/```/g, '').trim();
            console.log('DEBUG: Quiz AI Response:', cleanedResult);

            let parsedQuiz;
            try {
                parsedQuiz = JSON.parse(cleanedResult);
            } catch (e) {
                console.error('JSON Parse Error:', e);
                Alert.alert('Error', 'AI returned invalid JSON. Try again.');
                return;
            }

            let finalQuiz = [];

            if (Array.isArray(parsedQuiz)) {
                finalQuiz = parsedQuiz;
            } else if (parsedQuiz.questions && Array.isArray(parsedQuiz.questions)) {
                finalQuiz = parsedQuiz.questions;
            } else if (parsedQuiz.quiz && Array.isArray(parsedQuiz.quiz)) {
                finalQuiz = parsedQuiz.quiz;
            } else {
                console.warn('Unexpected JSON structure:', parsedQuiz);
                Alert.alert('Error', `Unexpected format. Keys found: ${Object.keys(parsedQuiz).join(', ')}`);
                return;
            }

            setQuiz(finalQuiz);

            if (fileName && finalQuiz.length > 0) {
                await AsyncStorage.setItem(`quiz_${fileName}`, JSON.stringify(finalQuiz));
                await AsyncStorage.setItem(`quiz_config_${fileName}`, JSON.stringify(config));
                await AsyncStorage.setItem(`quiz_source_${fileName}`, text);
            }
        } catch (error) {
            console.error('Quiz Gen Error:', error);
            Alert.alert('Error', 'Failed to generate quiz.');
        } finally {
            setLoading(false);
        }
    };

    const handleManualGenerate = () => {
        if (!inputText.trim()) {
            Alert.alert('Error', 'Please enter some text.');
            return;
        }
        generateQuizFromText(inputText);
    };

    const handleSelectOption = (questionIndex: number, optionIndex: number) => {
        if (submitted) return; // Prevent changing after submit
        setUserAnswers(prev => ({
            ...prev,
            [questionIndex]: optionIndex
        }));
    };

    const toggleRevealAnswer = (index: number) => {
        setRevealedAnswers(prev => ({
            ...prev,
            [index]: !prev[index]
        }));
    };

    const handleSubmit = async () => {
        if (config.type === 'mcq') {
            if (Object.keys(userAnswers).length < quiz.length) {
                Alert.alert('Incomplete', 'Please answer all questions before submitting.');
                return;
            }

            let calculatedScore = 0;
            const incorrectTopics = new Set<string>();

            quiz.forEach((q, index) => {
                if (userAnswers[index] === q.correctAnswer) {
                    calculatedScore++;
                } else if (q.topic) {
                    incorrectTopics.add(q.topic);
                }
            });

            console.log('Weak Topics:', Array.from(incorrectTopics));
            setWeakTopics(Array.from(incorrectTopics));
            setScore(calculatedScore);
            setSubmitted(true);
            Alert.alert('Quiz Completed', `You scored ${calculatedScore} / ${quiz.length}!`);

            // Save Score for Home Dashboard
            try {
                const result = {
                    date: new Date().toISOString(),
                    score: calculatedScore,
                    total: quiz.length,
                    fileName: fileName || 'Manual Quiz'
                };

                const existingScores = await AsyncStorage.getItem('user_quiz_scores');
                const scores = existingScores ? JSON.parse(existingScores) : [];
                scores.push(result);
                await AsyncStorage.setItem('user_quiz_scores', JSON.stringify(scores));

                // Save Study Data for Home Screen (Smart Focus)
                if (incorrectTopics.size > 0) {
                    const weakTopicsArr = Array.from(incorrectTopics);
                    const currentFileName = fileName || 'Manual Quiz';

                    await AsyncStorage.setItem('last_quiz_weak_topics', JSON.stringify(weakTopicsArr));
                    // Save source text for generating guide later
                    if (sourceText) {
                        await AsyncStorage.setItem('last_quiz_source_text', sourceText);
                    }
                    // Save filename for display
                    await AsyncStorage.setItem('last_quiz_file_name', currentFileName);

                    // Sync to Backend
                    if (user) {
                        try {
                            const { error } = await supabase
                                .from('user_study_data')
                                .upsert({
                                    user_id: user.id,
                                    weak_topics: weakTopicsArr,
                                    source_text: sourceText,
                                    quiz_filename: currentFileName,
                                    updated_at: new Date().toISOString()
                                });

                            if (error) console.error('Supabase Sync Error:', error);
                            else console.log('Study data synced to cloud');
                        } catch (err) {
                            console.error('Backend Sync Exception:', err);
                        }
                    }
                }
            } catch (error) {
                console.log('Error saving quiz score:', error);
            }
        } else {
            // Essay mode just finishes
            setSubmitted(true);
            Alert.alert('Review Completed', 'Great job reviewing! Self-grade your understanding.');
        }
    };

    const handleGenerateStudyGuide = async () => {
        if (weakTopics.length === 0) return;
        setGuideLoading(true);
        try {
            const guide = await aiService.generateStudyGuide(weakTopics, sourceText);
            setStudyGuide(guide);
        } catch (error) {
            Alert.alert('Error', 'Failed to generate study guide.');
        } finally {
            setGuideLoading(false);
        }
    };

    if (extracting) {
        return (
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color="#5B50F6" />
                    <Text style={styles.loadingText}>Extracting text from PDF...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (loading) {
        return (
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color="#5B50F6" />
                    <Text style={styles.loadingText}>Generating intelligent quiz...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
                    <Feather name="arrow-left" size={24} color="#1A1A1A" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>AI Quiz Creator</Text>
            </View>

            <ScrollView contentContainerStyle={styles.container}>
                <View style={styles.headerRow}>
                    <Text style={[styles.title, { marginBottom: 0 }]}>Practice Mode</Text>
                    <TouchableOpacity onPress={() => setShowSettings(true)} style={styles.settingsBtn}>
                        <Feather name="settings" size={22} color="#5B50F6" />
                    </TouchableOpacity>
                </View>

                {/* Settings Modal */}
                <Modal visible={showSettings} animationType="slide" transparent>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitle}>Quiz Settings</Text>

                            <Text style={styles.label}>Quiz Type</Text>
                            <View style={styles.optionRow}>
                                <TouchableOpacity
                                    style={[styles.typeOption, config.type === 'mcq' && styles.typeOptionSelected]}
                                    onPress={() => setConfig({ ...config, type: 'mcq' })}
                                >
                                    <Text style={[styles.typeText, config.type === 'mcq' && styles.typeTextSelected]}>Multiple Choice</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.typeOption, config.type === 'essay' && styles.typeOptionSelected]}
                                    onPress={() => setConfig({ ...config, type: 'essay' })}
                                >
                                    <Text style={[styles.typeText, config.type === 'essay' && styles.typeTextSelected]}>Essay / Short Answer</Text>
                                </TouchableOpacity>
                            </View>

                            <Text style={styles.label}>Number of Questions: {config.count}</Text>
                            <View style={styles.optionRow}>
                                {[3, 5, 10, 15].map(num => (
                                    <TouchableOpacity
                                        key={num}
                                        style={[styles.countOption, config.count === num && styles.countOptionSelected]}
                                        onPress={() => setConfig({ ...config, count: num })}
                                    >
                                        <Text style={[styles.countText, config.count === num && styles.countTextSelected]}>{num}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <TouchableOpacity style={styles.saveBtn} onPress={() => {
                                setShowSettings(false);
                                // If quiz exists, prompt to regenerate? Or just let user click generate
                                if (quiz.length > 0) {
                                    Alert.alert(
                                        'Update Quiz?',
                                        'Do you want to regenerate the quiz with these new settings?',
                                        [
                                            { text: 'Cancel', style: 'cancel' },
                                            {
                                                text: 'Regenerate', onPress: () => {
                                                    if (fileName) handleExtractAndGenerate();
                                                    else handleManualGenerate();
                                                }
                                            }
                                        ]
                                    );
                                }
                            }}>
                                <Text style={styles.saveBtnText}>Save Settings</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                {!fileUrl && !quiz.length && (
                    <>
                        <TextInput
                            style={styles.input}
                            placeholder="Paste notes content here..."
                            multiline
                            numberOfLines={6}
                            value={inputText}
                            onChangeText={setInputText}
                        />
                        <TouchableOpacity style={styles.button} onPress={handleManualGenerate}>
                            <Text style={styles.buttonText}>Generate Quiz</Text>
                        </TouchableOpacity>
                    </>
                )}

                {fileUrl && !quiz.length && !loading && !extracting && (
                    <View style={styles.centerContainer}>
                        <Text style={styles.errorText}>Something went wrong loading the quiz.</Text>
                        <TouchableOpacity style={styles.button} onPress={handleExtractAndGenerate}>
                            <Text style={styles.buttonText}>Try Again</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {quiz.length > 0 && (
                    <View style={styles.quizContainer}>
                        <Text style={styles.headerTitle}>AI Generated Quiz ({config.type === 'mcq' ? 'Multiple Choice' : 'Essay'})</Text>

                        {submitted && config.type === 'mcq' && (
                            <View style={styles.scoreCard}>
                                <Text style={styles.scoreTitle}>Your Score</Text>
                                <Text style={styles.scoreValue}>{score} / {quiz.length}</Text>
                                <Text style={styles.scorePercent}>{Math.round((score / quiz.length) * 100)}%</Text>

                                {weakTopics.length > 0 && (
                                    <TouchableOpacity
                                        style={styles.focusBtn}
                                        onPress={() => (navigation as any).navigate('MainTabs', { screen: 'StudyTab' })}
                                    >
                                        <Feather name="zap" size={20} color="white" style={{ marginRight: 10 }} />
                                        <Text style={styles.focusBtnText}>Focus on Weak Topics</Text>
                                        <Feather name="arrow-right" size={20} color="white" style={{ marginLeft: 10 }} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}

                        {quiz.map((q, qIndex) => (
                            <View key={qIndex} style={styles.questionCard}>
                                <Text style={styles.questionText}>{qIndex + 1}. {q.question}</Text>

                                {config.type === 'mcq' && q.options && (
                                    <>
                                        {q.options.map((opt: string, optIndex: number) => {
                                            const isSelected = userAnswers[qIndex] === optIndex;
                                            const isCorrect = q.correctAnswer === optIndex;
                                            const isWrong = isSelected && !isCorrect;

                                            let optionStyle = styles.optionButton;
                                            let textStyle = styles.optionText;
                                            let iconName: any = "circle";
                                            let iconColor = "#ccc";

                                            if (submitted) {
                                                if (isCorrect) {
                                                    optionStyle = styles.optionCorrect;
                                                    textStyle = styles.optionTextCorrect;
                                                    iconName = "check-circle";
                                                    iconColor = "#2ECC71";
                                                } else if (isWrong) {
                                                    optionStyle = styles.optionWrong;
                                                    textStyle = styles.optionTextWrong;
                                                    iconName = "x-circle";
                                                    iconColor = "#FF3B30";
                                                }
                                            } else {
                                                if (isSelected) {
                                                    optionStyle = styles.optionSelected;
                                                    textStyle = styles.optionTextSelected;
                                                    iconName = "check-circle";
                                                    iconColor = "#5B50F6";
                                                }
                                            }

                                            return (
                                                <TouchableOpacity
                                                    key={optIndex}
                                                    style={[styles.baseOption, optionStyle]}
                                                    onPress={() => handleSelectOption(qIndex, optIndex)}
                                                    activeOpacity={0.7}
                                                >
                                                    <Feather name={iconName} size={20} color={iconColor} style={{ marginRight: 10 }} />
                                                    <Text style={textStyle}>{opt}</Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </>
                                )}

                                {config.type === 'essay' && (
                                    <View>
                                        <TextInput
                                            style={styles.essayInput}
                                            placeholder="Type your answer here (optional)..."
                                            multiline
                                        />
                                        <TouchableOpacity
                                            style={styles.revealBtn}
                                            onPress={() => toggleRevealAnswer(qIndex)}
                                        >
                                            <Text style={styles.revealBtnText}>{revealedAnswers[qIndex] ? 'Hide Answer' : 'Show Answer'}</Text>
                                        </TouchableOpacity>
                                        {revealedAnswers[qIndex] && (
                                            <View style={styles.answerBox}>
                                                <Text style={styles.answerLabel}>Model Answer:</Text>
                                                <Text style={styles.answerText}>{q.answer}</Text>
                                            </View>
                                        )}
                                    </View>
                                )}

                            </View>
                        ))}

                        {!submitted ? (
                            <TouchableOpacity style={styles.submitButton} onPress={handleSubmit}>
                                <Text style={styles.submitButtonText}>{config.type === 'mcq' ? 'Submit Answers' : 'Finish Review'}</Text>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
                                <Text style={styles.buttonText}>Done</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 24,
        backgroundColor: '#F8F9FE',
        flexGrow: 1,
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: '#8F9BB3',
        fontWeight: '600',
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        marginBottom: 24,
        textAlign: 'center',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    safeArea: {
        flex: 1,
        backgroundColor: '#F8F9FE',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingVertical: 16,
    },
    backButton: {
        width: 42,
        height: 42,
        borderRadius: 14,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
        marginRight: 16,
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        padding: 24,
        fontSize: 16,
        minHeight: 200,
        marginBottom: 24,
        textAlignVertical: 'top',
        color: '#1A1A1A',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.03,
        shadowRadius: 16,
        elevation: 3,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    button: {
        backgroundColor: '#5B50F6',
        paddingVertical: 18,
        borderRadius: 18,
        alignItems: 'center',
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 8,
    },
    buttonText: {
        color: '#fff',
        fontSize: 17,
        fontWeight: 'bold',
    },
    quizContainer: {
        paddingBottom: 40,
    },
    questionCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 32,
        padding: 28,
        marginBottom: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.04,
        shadowRadius: 20,
        elevation: 6,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    questionText: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 20,
        color: '#1A1A1A',
        lineHeight: 28,
        letterSpacing: -0.3,
    },
    baseOption: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'transparent',
    },
    optionButton: {
        backgroundColor: '#F8F9FE',
        borderColor: '#E0E7FF',
    },
    optionSelected: {
        backgroundColor: '#F0EFFF',
        borderColor: '#5B50F6',
    },
    optionCorrect: {
        backgroundColor: '#E8F5E9',
        borderColor: '#2ECC71',
    },
    optionWrong: {
        backgroundColor: '#FFEBEE',
        borderColor: '#FF3B30',
    },
    optionText: {
        fontSize: 15,
        color: '#1A1A1A',
        flex: 1,
        fontWeight: 'bold',
    },
    optionTextSelected: {
        fontSize: 15,
        color: '#5B50F6',
        fontWeight: 'bold',
        flex: 1,
    },
    optionTextCorrect: {
        fontSize: 15,
        color: '#2ECC71',
        fontWeight: 'bold',
        flex: 1,
    },
    optionTextWrong: {
        fontSize: 15,
        color: '#FF3B30',
        fontWeight: 'bold',
        flex: 1,
    },
    submitButton: {
        backgroundColor: '#5B50F6',
        paddingVertical: 18,
        borderRadius: 18,
        alignItems: 'center',
        marginTop: 10,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 15,
        elevation: 10,
    },
    submitButtonText: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: 'bold',
        letterSpacing: 0.5,
    },
    scoreCard: {
        backgroundColor: '#5B50F6',
        borderRadius: 32,
        padding: 32,
        alignItems: 'center',
        marginBottom: 24,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
    },
    scoreTitle: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 13,
        textTransform: 'uppercase',
        fontWeight: 'bold',
        marginBottom: 8,
        letterSpacing: 1,
    },
    scoreValue: {
        color: '#FFF',
        fontSize: 48,
        fontWeight: 'bold',
    },
    scorePercent: {
        color: '#FFF',
        fontSize: 18,
        marginTop: 8,
        fontWeight: '600',
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
        paddingHorizontal: 4,
    },
    settingsBtn: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: '#F4F3FF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        width: '88%',
        backgroundColor: '#FFFFFF',
        borderRadius: 32,
        padding: 32,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 20 },
        shadowOpacity: 0.1,
        shadowRadius: 30,
        elevation: 15,
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 24,
        textAlign: 'center',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    label: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 12,
        color: '#1A1A1A',
        marginLeft: 4,
    },
    optionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 28,
        flexWrap: 'wrap',
    },
    typeOption: {
        width: '48%',
        paddingVertical: 14,
        borderRadius: 16,
        backgroundColor: '#F8F9FE',
        alignItems: 'center',
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    typeOptionSelected: {
        backgroundColor: '#5B50F6',
        borderColor: '#5B50F6',
    },
    typeText: {
        fontWeight: 'bold',
        color: '#8F9BB3',
        fontSize: 14,
    },
    typeTextSelected: {
        color: 'white',
    },
    countOption: {
        width: '23%',
        paddingVertical: 12,
        borderRadius: 14,
        backgroundColor: '#F8F9FE',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    countOptionSelected: {
        backgroundColor: '#5B50F6',
        borderColor: '#5B50F6',
    },
    countText: {
        fontWeight: 'bold',
        color: '#8F9BB3',
    },
    countTextSelected: {
        color: 'white',
    },
    saveBtn: {
        backgroundColor: '#5B50F6',
        paddingVertical: 18,
        borderRadius: 18,
        alignItems: 'center',
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
        elevation: 8,
    },
    saveBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    },
    essayInput: {
        backgroundColor: '#F8F9FE',
        borderRadius: 16,
        padding: 18,
        minHeight: 120,
        textAlignVertical: 'top',
        marginBottom: 12,
        color: '#1A1A1A',
        fontSize: 15,
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    revealBtn: {
        paddingVertical: 10,
        paddingHorizontal: 20,
        backgroundColor: '#F0EFFF',
        borderRadius: 12,
        alignSelf: 'flex-start',
    },
    revealBtnText: {
        color: '#5B50F6',
        fontWeight: 'bold',
        fontSize: 13,
    },
    answerBox: {
        marginTop: 16,
        padding: 20,
        backgroundColor: '#F0FFF4',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#C6F6D5',
    },
    answerLabel: {
        fontWeight: 'bold',
        color: '#2ECC71',
        marginBottom: 8,
        fontSize: 14,
        textTransform: 'uppercase',
    },
    answerText: {
        color: '#1A1A1A',
        lineHeight: 24,
        fontSize: 15,
    },
    errorText: {
        fontSize: 16,
        color: '#FF3B30',
        marginBottom: 24,
        textAlign: 'center',
        fontWeight: 'bold',
    },
    weakTopicsContainer: {
        marginTop: 24,
        width: '100%',
        backgroundColor: 'rgba(255,255,255,0.15)',
        padding: 24,
        borderRadius: 24,
    },
    weakTopicsTitle: {
        color: 'white',
        fontWeight: 'bold',
        marginBottom: 16,
        fontSize: 14,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    tagsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 20,
    },
    topicTag: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        marginRight: 10,
        marginBottom: 10,
    },
    topicText: {
        color: 'white',
        fontSize: 13,
        fontWeight: 'bold',
    },
    studyGuideBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
        paddingVertical: 14,
        borderRadius: 14,
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 2,
    },
    studyGuideBtnText: {
        color: '#5B50F6',
        fontWeight: 'bold',
        fontSize: 15,
    },
    guideCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 32,
        padding: 28,
        marginBottom: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.04,
        shadowRadius: 20,
        elevation: 6,
        borderLeftWidth: 8,
        borderLeftColor: '#5B50F6',
    },
    guideTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 16,
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    guideText: {
        fontSize: 15,
        lineHeight: 28,
        color: '#1A1A1A',
    },
    focusBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#5B50F6',
        paddingVertical: 16,
        borderRadius: 18,
        marginTop: 20,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 8,
    },
    focusBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    }
});
