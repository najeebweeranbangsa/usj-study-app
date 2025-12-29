import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function HomeScreen() {
    const navigation = useNavigation<NativeStackNavigationProp<any>>();
    const { user } = useAuth();

    // Get first name or default to 'Student'
    const fullName = user?.user_metadata?.full_name || 'Student';
    const firstName = fullName.split(' ')[0];

    const [uploading, setUploading] = useState(false);
    const [quizStats, setQuizStats] = useState({
        latestScore: 0,
        averageScore: 0,
        totalQuizzes: 0,
        trend: 0 // positive or negative growth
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
                const scores = JSON.parse(data);
                if (scores.length > 0) {
                    const latest = scores[scores.length - 1];
                    const latestPercent = (latest.score / latest.total) * 100;

                    const totalPercent = scores.reduce((acc: number, curr: any) => acc + (curr.score / curr.total) * 100, 0);
                    const avg = totalPercent / scores.length;

                    // Calculate trend (Last 3 vs Previous) - Simple approach: Latest vs Avg
                    const trend = latestPercent - avg;

                    setQuizStats({
                        latestScore: Math.round(latestPercent),
                        averageScore: Math.round(avg),
                        totalQuizzes: scores.length,
                        trend: Math.round(trend)
                    });
                }
            }
        } catch (error) {
            console.log('Error loading stats:', error);
        }
    };

    const handlePickAndUpload = async () => {
        if (!user) return;
        // ... (existing code) ...
    };

    // ... (existing helper functions) ...

    const quotes = [
        "Believe you can and you're halfway there.",
        "Your only limit is your mind.",
        "Focus on progress, not perfection.",
        "Dream big. Work hard. Stay humble.",
        "The secret of getting ahead is getting started.",
        "Don't stop until you're proud.",
        "Success is sum of small efforts repeated daily."
    ];

    const randomQuote = React.useMemo(() => {
        return quotes[Math.floor(Math.random() * quotes.length)];
    }, []);

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good Morning,';
        if (hour < 18) return 'Good Afternoon,';
        return 'Good Evening,';
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.logoRow}>
                    <View style={styles.logoContainer}>
                        <Feather name="zap" size={24} color="white" />
                    </View>
                    <Text style={styles.headerTitle}>StudyBuddy</Text>
                </View>
                <TouchableOpacity style={styles.avatar} onPress={() => navigation.navigate('SettingsTab')}>
                    {user?.user_metadata?.avatar_url ? (
                        <Image
                            source={{ uri: user.user_metadata.avatar_url }}
                            style={{ width: 40, height: 40, borderRadius: 20 }}
                        />
                    ) : (
                        <Text style={styles.avatarText}>{firstName[0]}</Text>
                    )}
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>

                {/* Hero Card */}
                <LinearGradient
                    colors={['#5B50F6', '#7165FA']}
                    style={styles.heroCard}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <Text style={styles.heroGreeting}>{getGreeting()}</Text>
                    <Text style={styles.heroWelcome}>{firstName}!</Text>
                    <Text style={styles.heroQuestion}>{randomQuote}</Text>
                </LinearGradient>

                {/* Stats Row */}
                <View style={styles.statsRow}>
                    <TouchableOpacity
                        style={styles.statCard}
                        onPress={() => navigation.navigate('Stats')}
                    >
                        <View style={styles.statIconBg}>
                            <Feather name="layers" size={20} color="#5B50F6" />
                        </View>
                        <Text style={styles.statValue}>{quizStats.totalQuizzes}</Text>
                        <Text style={styles.statLabel}>Quizzes Taken</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.statCard}
                        onPress={() => navigation.navigate('Stats')}
                    >
                        <View style={[styles.statIconBg, { backgroundColor: '#E0F8E9' }]}>
                            <Feather name="bar-chart-2" size={20} color="#2ECC71" />
                        </View>
                        <Text style={styles.statValue}>{quizStats.latestScore}%</Text>
                        <Text style={styles.statLabel}>Avg Score</Text>
                    </TouchableOpacity>
                </View>

                {/* Transform Action - Now styled like the Focus Section */}
                <TouchableOpacity
                    style={styles.transformCard}
                    onPress={handlePickAndUpload}
                    disabled={uploading}
                >
                    <View style={styles.transformIconContainer}>
                        {uploading ? (
                            <ActivityIndicator size="small" color="#5B50F6" />
                        ) : (
                            <Feather name="upload-cloud" size={32} color="#7165FA" />
                        )}
                    </View>
                    <Text style={styles.transformTitle}>
                        {uploading ? 'Uploading...' : 'Transform Study Material'}
                    </Text>
                    <Text style={styles.transformSubtitle}>
                        {uploading ? 'Please wait a moment' : 'Paste notes or drop a PDF to begin'}
                    </Text>
                </TouchableOpacity>

            </ScrollView>
        </SafeAreaView>
    );
}


const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#F8F9FE',
    },
    container: { // Kept for backward compatibility if needed, but safeArea is primary
        flex: 1,
        backgroundColor: '#F8F9FE',
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 100,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 10,
        marginBottom: 10,
    },
    logoRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    logoContainer: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: '#5B50F6',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 4,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#EFEEFE',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#fff',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    avatarText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#5B50F6',
    },
    heroCard: {
        borderRadius: 24,
        padding: 24,
        marginBottom: 24,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 16,
        elevation: 8,
        minHeight: 160,
        justifyContent: 'center',
    },
    heroGreeting: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    heroWelcome: {
        color: '#FFF',
        fontSize: 32,
        fontWeight: 'bold',
        marginBottom: 12,
    },
    heroQuestion: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 15,
        lineHeight: 22,
        fontWeight: '500',
        fontStyle: 'italic',
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 24,
    },
    statCard: {
        backgroundColor: '#FFF',
        width: '48%',
        padding: 20,
        borderRadius: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 12,
        elevation: 3,
        alignItems: 'flex-start',
    },
    statIconBg: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: '#EFEEFE',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    statValue: {
        color: '#1A1A1A',
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    statLabel: {
        color: '#8F9BB3',
        fontSize: 13,
        fontWeight: '600',
    },

    transformCard: {
        borderWidth: 2,
        borderColor: '#E4E9F2',
        borderStyle: 'dashed',
        borderRadius: 24,
        padding: 30,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fbfbff',
    },
    transformIconContainer: {
        width: 64,
        height: 64,
        borderRadius: 20,
        backgroundColor: '#F4F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    transformTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#1A1A1A',
        marginBottom: 8,
        textAlign: 'center',
    },
    transformSubtitle: {
        fontSize: 14,
        color: '#8F9BB3',
        textAlign: 'center',
        lineHeight: 22,
    },
});
