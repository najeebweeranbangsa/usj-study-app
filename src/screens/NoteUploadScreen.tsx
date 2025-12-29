import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { aiService } from '../services/ai';
import { Feather } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabase';

export default function NoteUploadScreen() {
    const { user } = useAuth();

    // Smart Study State
    const [weakTopics, setWeakTopics] = useState<string[]>([]);
    const [studyGuide, setStudyGuide] = useState('');
    const [guideLoading, setGuideLoading] = useState(false);
    const [sourceText, setSourceText] = useState('');
    const [quizFileName, setQuizFileName] = useState('');

    const navigation = useNavigation<NativeStackNavigationProp<any>>();

    useFocusEffect(
        React.useCallback(() => {
            loadStudyData();
        }, [])
    );

    const loadStudyData = async () => {
        try {
            // 1. Try Local Storage first
            const topicsData = await AsyncStorage.getItem('last_quiz_weak_topics');
            const sourceData = await AsyncStorage.getItem('last_quiz_source_text');
            const fileNameData = await AsyncStorage.getItem('last_quiz_file_name');
            const guideData = await AsyncStorage.getItem('last_quiz_study_guide');

            if (topicsData) setWeakTopics(JSON.parse(topicsData));
            if (sourceData) setSourceText(sourceData);
            if (fileNameData) setQuizFileName(fileNameData);
            if (guideData) setStudyGuide(guideData);

            // 2. If missing local data, try fetching from Backend
            if (user && (!topicsData || !sourceData)) {
                console.log('Fetching study data from backend...');
                const { data, error } = await supabase
                    .from('user_study_data')
                    .select('*')
                    .eq('user_id', user.id)
                    .single();

                if (data && !error) {
                    if (data.weak_topics) {
                        setWeakTopics(data.weak_topics);
                        await AsyncStorage.setItem('last_quiz_weak_topics', JSON.stringify(data.weak_topics));
                    }
                    if (data.source_text) {
                        setSourceText(data.source_text);
                        await AsyncStorage.setItem('last_quiz_source_text', data.source_text);
                    }
                    if (data.quiz_filename) {
                        setQuizFileName(data.quiz_filename);
                        await AsyncStorage.setItem('last_quiz_file_name', data.quiz_filename);
                    }
                    if (data.study_guide) {
                        setStudyGuide(data.study_guide);
                        await AsyncStorage.setItem('last_quiz_study_guide', data.study_guide);
                    }
                }
            }
        } catch (e) {
            console.log('Error loading study data:', e);
        }
    };

    const handleGenerateStudyGuide = async () => {
        if (weakTopics.length === 0 || !sourceText) {
            Alert.alert('Missing Info', 'Need quiz context to generate guide.');
            return;
        }
        setGuideLoading(true);
        try {
            const guide = await aiService.generateStudyGuide(weakTopics, sourceText);
            setStudyGuide(guide);

            // Save locally
            await AsyncStorage.setItem('last_quiz_study_guide', guide);

            // Sync to backend
            if (user) {
                await supabase
                    .from('user_study_data')
                    .update({
                        study_guide: guide,
                        updated_at: new Date().toISOString()
                    })
                    .eq('user_id', user.id);
            }
        } catch (error) {
            Alert.alert('Error', 'Failed to generate study guide.');
        } finally {
            setGuideLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Study Dashboard</Text>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>

                {/* Smart Study Focus Section */}
                {weakTopics.length > 0 ? (
                    <View style={styles.focusSection}>
                        <View style={styles.focusHeader}>
                            <View style={styles.iconContainer}>
                                <Feather name="target" size={24} color="#5B50F6" />
                            </View>
                            <Text style={styles.focusTitle}>Focus Areas: {quizFileName}</Text>
                        </View>

                        <View style={styles.tagsRow}>
                            {weakTopics.map((topic, i) => (
                                <View key={i} style={styles.topicTag}>
                                    <View style={styles.bulletPoint} />
                                    <Text style={styles.topicText}>{topic}</Text>
                                </View>
                            ))}
                        </View>

                        <Text style={styles.sourceText}>Based on: {quizFileName}</Text>

                        <View style={styles.divider} />

                        {!studyGuide && !guideLoading && (
                            <TouchableOpacity style={styles.studyGuideBtn} onPress={handleGenerateStudyGuide}>
                                <Feather name="book-open" size={20} color="white" style={{ marginRight: 10 }} />
                                <Text style={styles.studyGuideBtnText}>Generate Tailored Study Guide</Text>
                                <Feather name="arrow-right" size={16} color="white" style={{ marginLeft: 10 }} />
                            </TouchableOpacity>
                        )}

                        {guideLoading && (
                            <View style={styles.loadingContainer}>
                                <ActivityIndicator size="large" color="#5B50F6" />
                                <Text style={styles.loadingText}>Structuring knowledge...</Text>
                            </View>
                        )}

                        {studyGuide ? (
                            <View style={styles.guideCard}>
                                <View style={styles.guideHeader}>
                                    <Text style={styles.guideTitle}>📚 Personal Study Plan</Text>
                                    <TouchableOpacity onPress={async () => {
                                        setStudyGuide('');
                                        await AsyncStorage.removeItem('last_quiz_study_guide');
                                        // Optional: Clear from backend too? Maybe keep history.
                                        // For now, UI close only clears view.
                                    }}>
                                        <Feather name="x-circle" size={24} color="#FF3B30" />
                                    </TouchableOpacity>
                                </View>
                                <Text style={styles.guideText}>{studyGuide}</Text>

                                <TouchableOpacity style={styles.finishBtn} onPress={async () => {
                                    setStudyGuide('');
                                    await AsyncStorage.removeItem('last_quiz_study_guide');
                                }}>
                                    <Text style={styles.finishBtnText}>Complete Session</Text>
                                </TouchableOpacity>
                            </View>
                        ) : null}
                    </View>
                ) : (
                    <View style={styles.emptyState}>
                        <View style={styles.emptyIconBg}>
                            <Feather name="zap" size={48} color="#5B50F6" />
                        </View>
                        <Text style={styles.emptyText}>No Active Study Focus</Text>
                        <Text style={styles.emptySubtext}>Take a quiz from your library to unlock personalized study recommendations and AI-generated guides.</Text>

                        <TouchableOpacity style={styles.libraryBtn} onPress={() => navigation.navigate('LibraryTab')}>
                            <Text style={styles.libraryBtnText}>Go to Library</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#F8F9FE',
    },
    header: {
        paddingHorizontal: 20,
        paddingVertical: 15,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0',
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1A1A1A',
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    focusSection: {
        backgroundColor: '#fff',
        borderRadius: 24,
        padding: 24,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
    },
    focusHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    iconContainer: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: '#EFEEFE',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14,
    },
    focusTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1A1A1A',
        flex: 1,
    },
    focusSubtitle: {
        fontSize: 15,
        color: '#666',
        lineHeight: 22,
        marginBottom: 20,
    },
    tagsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 10,
    },
    topicTag: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#E0E0E0',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        marginRight: 10,
        marginBottom: 10,
    },
    bulletPoint: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#FF3B30',
        marginRight: 8,
    },
    topicText: {
        color: '#333',
        fontSize: 14,
        fontWeight: '600',
    },
    sourceText: {
        fontSize: 12,
        color: '#888',
        marginBottom: 15,
        fontStyle: 'italic',
    },
    divider: {
        height: 1,
        backgroundColor: '#F0F0F0',
        marginVertical: 20,
    },
    studyGuideBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#5B50F6',
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderRadius: 16,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    studyGuideBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    },
    loadingContainer: {
        alignItems: 'center',
        marginVertical: 20,
    },
    loadingText: {
        marginTop: 12,
        color: '#666',
        fontSize: 14,
    },
    guideCard: {
        marginTop: 10,
        backgroundColor: '#F8F9FE',
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: '#E0E0E0',
    },
    guideHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    guideTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1A1A1A',
    },
    guideText: {
        fontSize: 15,
        lineHeight: 26,
        color: '#333',
    },
    finishBtn: {
        marginTop: 20,
        alignSelf: 'center',
        paddingVertical: 10,
        paddingHorizontal: 20,
    },
    finishBtnText: {
        color: '#5B50F6',
        fontWeight: '600',
        fontSize: 15,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 60,
        paddingHorizontal: 20,
    },
    emptyIconBg: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#EFEEFE',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 24,
    },
    emptyText: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1A1A1A',
        marginBottom: 10,
    },
    emptySubtext: {
        fontSize: 16,
        color: '#888',
        textAlign: 'center',
        lineHeight: 24,
        marginBottom: 30,
    },
    libraryBtn: {
        backgroundColor: '#1A1A1A',
        paddingVertical: 14,
        paddingHorizontal: 30,
        borderRadius: 12,
    },
    libraryBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    }
});
