import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';

type QuizScore = {
    date: string;
    score: number;
    total: number;
    fileName: string;
};

export default function StatsScreen() {
    const navigation = useNavigation();
    const { user } = useAuth();
    const [scores, setScores] = useState<QuizScore[]>([]);
    const [stats, setStats] = useState({
        totalQuizzes: 0,
        averageScore: 0,
        bestScore: 0,
    });

    useFocusEffect(
        React.useCallback(() => {
            loadStats();
        }, [])
    );

    const loadStats = async () => {
        try {
            const data = await AsyncStorage.getItem('user_quiz_scores');
            if (data) {
                const parsedScores: QuizScore[] = JSON.parse(data);
                // Sort by date (newest first)
                parsedScores.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

                // Deduplicate by cleaned filename (keep only the latest)
                const uniqueScores: QuizScore[] = [];
                const seenFiles = new Set<string>();

                for (const score of parsedScores) {
                    const cleanedName = score.fileName.replace(/^\d+_/, '');
                    if (!seenFiles.has(cleanedName)) {
                        seenFiles.add(cleanedName);
                        uniqueScores.push({
                            ...score,
                            fileName: cleanedName
                        });
                    }
                }

                setScores(uniqueScores);

                if (parsedScores.length > 0) {
                    const totalQuizzes = parsedScores.length; // Use raw count for total quizzes stat
                    const totalPercent = parsedScores.reduce((acc, curr) => acc + (curr.score / curr.total) * 100, 0);
                    const averageScore = Math.round(totalPercent / totalQuizzes);
                    const bestScore = Math.round(Math.max(...parsedScores.map(s => (s.score / s.total) * 100)));

                    setStats({
                        totalQuizzes,
                        averageScore,
                        bestScore
                    });
                }
            }
        } catch (error) {
            console.log('Error loading stats:', error);
        }
    };

    const formatDate = (dateString: string) => {
        const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
        return new Date(dateString).toLocaleDateString(undefined, options);
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Feather name="arrow-left" size={24} color="#1A1A1A" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Performance Stats</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>

                {/* Summary Cards */}
                <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                        <View style={[styles.iconBg, { backgroundColor: '#EFEEFE' }]}>
                            <Feather name="layers" size={24} color="#5B50F6" />
                        </View>
                        <Text style={styles.statValue}>{stats.totalQuizzes}</Text>
                        <Text style={styles.statLabel}>Quizzes Taken</Text>
                    </View>
                    <View style={styles.statCard}>
                        <View style={[styles.iconBg, { backgroundColor: '#E0F8E9' }]}>
                            <Feather name="bar-chart-2" size={24} color="#2ECC71" />
                        </View>
                        <Text style={styles.statValue}>{stats.averageScore}%</Text>
                        <Text style={styles.statLabel}>Avg Score</Text>
                    </View>
                </View>

                <View style={styles.fullWidthCard}>
                    <View style={[styles.iconBg, { backgroundColor: '#FFF4E5' }]}>
                        <Feather name="award" size={24} color="#FF9500" />
                    </View>
                    <View style={styles.bestScoreText}>
                        <Text style={styles.statValue}>{stats.bestScore}%</Text>
                        <Text style={styles.statLabel}>Personal Best</Text>
                    </View>
                </View>

                <Text style={styles.sectionTitle}>Recent Quizzes</Text>

                {scores.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>No quizzes taken yet.</Text>
                    </View>
                ) : (
                    scores.map((item, index) => (
                        <View key={index} style={styles.historyCard}>
                            <View style={styles.historyIcon}>
                                <Feather name="file-text" size={20} color="#5B50F6" />
                            </View>
                            <View style={styles.historyInfo}>
                                <Text style={styles.historyFile}>{item.fileName || 'Unknown Quiz'}</Text>
                                <Text style={styles.historyDate}>{formatDate(item.date)}</Text>
                            </View>
                            <View style={styles.historyScore}>
                                <Text style={[styles.scoreText, { color: (item.score / item.total) >= 0.7 ? '#2ECC71' : '#FF3B30' }]}>
                                    {Math.round((item.score / item.total) * 100)}%
                                </Text>
                            </View>
                        </View>
                    ))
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
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingVertical: 16,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 12,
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
        fontSize: 28,
        fontWeight: 'bold',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    statCard: {
        backgroundColor: '#fff',
        borderRadius: 28,
        padding: 24,
        width: '48%',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.04,
        shadowRadius: 16,
        elevation: 4,
    },
    fullWidthCard: {
        backgroundColor: '#fff',
        borderRadius: 28,
        padding: 24,
        marginBottom: 32,
        flexDirection: 'row',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.04,
        shadowRadius: 16,
        elevation: 4,
    },
    iconBg: {
        width: 52,
        height: 52,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    bestScoreText: {
        marginLeft: 20,
    },
    statValue: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#1A1A1A',
        marginBottom: 4,
    },
    statLabel: {
        fontSize: 13,
        color: '#8F9BB3',
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1A1A1A',
        marginBottom: 16,
        marginLeft: 4,
    },
    historyCard: {
        backgroundColor: '#fff',
        borderRadius: 24,
        padding: 18,
        marginBottom: 14,
        flexDirection: 'row',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.03,
        shadowRadius: 12,
        elevation: 3,
    },
    historyIcon: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: '#F4F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    historyInfo: {
        flex: 1,
    },
    historyFile: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1A1A1A',
        marginBottom: 4,
    },
    historyDate: {
        fontSize: 12,
        color: '#8F9BB3',
        fontWeight: '500',
    },
    historyScore: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        backgroundColor: '#F8F9FE',
        minWidth: 50,
        alignItems: 'center',
    },
    scoreText: {
        fontSize: 15,
        fontWeight: 'bold',
    },
    emptyState: {
        padding: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyText: {
        color: '#8F9BB3',
        fontSize: 16,
        fontWeight: '600',
    },
});
