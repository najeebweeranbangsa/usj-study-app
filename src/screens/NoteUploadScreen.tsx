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

    const [allStudyData, setAllStudyData] = useState<any[]>([]);
    const [selectedDocIndex, setSelectedDocIndex] = useState(0);
    const [guideLoading, setGuideLoading] = useState(false);
    const [studyGuide, setStudyGuide] = useState('');

    const navigation = useNavigation<NativeStackNavigationProp<any>>();

    useFocusEffect(
        React.useCallback(() => {
            loadStudyData();
        }, [])
    );

    const loadStudyData = async () => {
        if (!user) return;
        try {
            console.log('Fetching all study data from backend...');
            const { data, error } = await supabase
                .from('user_study_data')
                .select('*')
                .eq('user_id', user.id)
                .order('updated_at', { ascending: false });

            if (data && !error) {
                setAllStudyData(data);
                if (data[0]) {
                    setStudyGuide(data[0].study_guide || '');
                }
            }
        } catch (e) {
            console.log('Error loading study data:', e);
        }
    };

    const currentData = allStudyData[selectedDocIndex] || null;
    const weakTopics = currentData?.weak_topics || [];
    const sourceText = currentData?.source_text || '';
    const quizFileName = currentData?.quiz_filename || '';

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

            // Sync to backend via upsert
            if (user && quizFileName) {
                await supabase
                    .from('user_study_data')
                    .upsert({
                        user_id: user.id,
                        quiz_filename: quizFileName,
                        study_guide: guide,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'user_id, quiz_filename' });

                // Refresh local list
                loadStudyData();
            }
        } catch (error) {
            Alert.alert('Error', 'Failed to generate study guide.');
        } finally {
            setGuideLoading(false);
        }
    };

    const renderFormattedText = (text: string) => {
        if (!text) return null;

        // Simple regex to split text by **bold** markers
        const parts = text.split(/(\*\*.*?\*\*)/g);

        return (
            <Text>
                {parts.map((part, index) => {
                    if (part.startsWith('**') && part.endsWith('**')) {
                        return (
                            <Text key={index} style={{ fontWeight: 'bold' }}>
                                {part.slice(2, -2)}
                            </Text>
                        );
                    }
                    // For non-bold parts, strip out any remaining # or * symbols
                    const cleanedPart = part.replace(/[#*]/g, '');
                    return <Text key={index}>{cleanedPart}</Text>;
                })}
            </Text>
        );
    };

    const cleanFileName = (name: string) => (name || '').replace(/^\d{10,}_/, '');

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Study Dashboard</Text>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                {allStudyData.length > 1 && (
                    <View style={styles.docSelector}>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            {allStudyData.map((data, idx) => (
                                <TouchableOpacity
                                    key={idx}
                                    style={[styles.docTab, selectedDocIndex === idx && styles.activeDocTab]}
                                    onPress={() => {
                                        setSelectedDocIndex(idx);
                                        setStudyGuide(data.study_guide || '');
                                    }}
                                >
                                    <Text style={[styles.docTabText, selectedDocIndex === idx && styles.activeDocTabText]}>
                                        {cleanFileName(data.quiz_filename)}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                )}

                {/* Smart Study Focus Section */}
                {currentData ? (
                    <View style={styles.focusSection}>
                        <View style={styles.focusHeader}>
                            <View style={styles.iconContainer}>
                                <Feather name="target" size={24} color="#5B50F6" />
                            </View>
                            <Text style={styles.focusTitle}>Focus Areas: {cleanFileName(quizFileName)}</Text>
                        </View>

                        <View style={styles.tagsRow}>
                            {weakTopics.map((topic, i) => (
                                <View key={i} style={styles.topicTag}>
                                    <View style={styles.bulletPoint} />
                                    <Text style={styles.topicText}>{topic}</Text>
                                </View>
                            ))}
                        </View>

                        <Text style={styles.sourceText}>Based on: {cleanFileName(quizFileName)}</Text>

                        <View style={styles.divider} />

                        {!studyGuide && !guideLoading && (
                            <TouchableOpacity style={styles.studyGuideBtn} onPress={handleGenerateStudyGuide}>
                                <Feather name="book-open" size={20} color="white" style={{ marginRight: 10 }} />
                                <Text style={styles.studyGuideBtnText}>Generate Weekly Study Plan</Text>
                                <Feather name="arrow-right" size={16} color="white" style={{ marginLeft: 10 }} />
                            </TouchableOpacity>
                        )}

                        {guideLoading && (
                            <View style={styles.loadingContainer}>
                                <ActivityIndicator size="large" color="#5B50F6" />
                                <Text style={styles.loadingText}>Designing your weekly plan...</Text>
                            </View>
                        )}

                        {studyGuide ? (
                            <View style={styles.guideCard}>
                                <View style={styles.guideHeader}>
                                    <Text style={styles.guideTitle}>📚 Weekly Study Plan</Text>
                                    <TouchableOpacity onPress={async () => {
                                        setStudyGuide('');
                                        await AsyncStorage.removeItem('last_quiz_study_guide');
                                        // Optional: Clear from backend too? Maybe keep history.
                                        // For now, UI close only clears view.
                                    }}>
                                        <Feather name="x-circle" size={24} color="#FF3B30" />
                                    </TouchableOpacity>
                                </View>
                                <Text style={styles.guideText}>{renderFormattedText(studyGuide)}</Text>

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
        paddingHorizontal: 24,
        paddingVertical: 16,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    scrollContent: {
        padding: 24,
        paddingTop: 12,
        paddingBottom: 40,
    },
    docSelector: {
        marginBottom: 20,
    },
    docTab: {
        backgroundColor: '#fff',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 20,
        marginRight: 10,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    activeDocTab: {
        backgroundColor: '#5B50F6',
        borderColor: '#5B50F6',
    },
    docTabText: {
        color: '#8F9BB3',
        fontWeight: '600',
        fontSize: 13,
    },
    activeDocTabText: {
        color: '#fff',
    },
    focusSection: {
        backgroundColor: '#fff',
        borderRadius: 32,
        padding: 28,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 6,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    focusHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: '#F4F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    focusTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1A1A1A',
        flex: 1,
        letterSpacing: -0.3,
    },
    tagsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 8,
    },
    topicTag: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8F9FE',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 16,
        marginRight: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    bulletPoint: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#FF3B30',
        marginRight: 10,
    },
    topicText: {
        color: '#1A1A1A',
        fontSize: 14,
        fontWeight: 'bold',
    },
    sourceText: {
        fontSize: 13,
        color: '#8F9BB3',
        marginBottom: 16,
        fontWeight: '500',
    },
    divider: {
        height: 1,
        backgroundColor: '#F8F9FE',
        marginVertical: 24,
    },
    studyGuideBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#5B50F6',
        paddingVertical: 18,
        paddingHorizontal: 28,
        borderRadius: 18,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 8,
    },
    studyGuideBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    },
    loadingContainer: {
        alignItems: 'center',
        marginVertical: 32,
    },
    loadingText: {
        marginTop: 16,
        color: '#8F9BB3',
        fontSize: 15,
        fontWeight: '600',
    },
    guideCard: {
        marginTop: 16,
        backgroundColor: '#FAFBFF',
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    guideHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    guideTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1A1A1A',
        letterSpacing: -0.3,
    },
    guideText: {
        fontSize: 15,
        lineHeight: 28,
        color: '#1A1A1A',
    },
    finishBtn: {
        marginTop: 32,
        alignSelf: 'center',
        paddingVertical: 12,
        paddingHorizontal: 24,
        backgroundColor: '#F4F3FF',
        borderRadius: 14,
    },
    finishBtnText: {
        color: '#5B50F6',
        fontWeight: 'bold',
        fontSize: 15,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 80,
        paddingHorizontal: 32,
    },
    emptyIconBg: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#F4F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 28,
    },
    emptyText: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1A1A1A',
        marginBottom: 12,
        letterSpacing: -0.5,
    },
    emptySubtext: {
        fontSize: 16,
        color: '#8F9BB3',
        textAlign: 'center',
        lineHeight: 26,
        marginBottom: 32,
        fontWeight: '500',
    },
    libraryBtn: {
        backgroundColor: '#5B50F6',
        paddingVertical: 16,
        paddingHorizontal: 32,
        borderRadius: 16,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
        elevation: 4,
    },
    libraryBtnText: {
        color: 'white',
        fontWeight: 'bold',
        fontSize: 16,
    }
});
