import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, ActivityIndicator, Alert } from 'react-native';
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

        Alert.alert(
            'Transform Material',
            'Choose how you want to provide your study content:',
            [
                {
                    text: 'Paste Notes',
                    onPress: () => navigation.navigate('Quiz')
                },
                {
                    text: 'Upload PDF',
                    onPress: async () => {
                        try {
                            const result = await DocumentPicker.getDocumentAsync({
                                type: ['application/pdf'],
                                copyToCacheDirectory: true,
                            });

                            if (result.canceled) return;

                            const file = result.assets[0];
                            setUploading(true);

                            // Create form data
                            const formData = new FormData();
                            formData.append('file', {
                                uri: file.uri,
                                name: file.name,
                                type: file.mimeType || 'application/octet-stream',
                            } as any);

                            // Process file name
                            const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
                            const fileNameToUpload = `${user.id}/${Date.now()}_${sanitizedFileName}`;

                            // Upload to Supabase
                            const { error } = await supabase.storage
                                .from('notes')
                                .upload(fileNameToUpload, formData, {
                                    contentType: file.mimeType ?? undefined,
                                    upsert: false
                                });

                            if (error) throw error;

                            // Get Public URL
                            const { data: { publicUrl } } = supabase.storage
                                .from('notes')
                                .getPublicUrl(fileNameToUpload);

                            // Navigate to Quiz with params
                            navigation.navigate('Quiz', {
                                fileUrl: publicUrl,
                                fileName: file.name
                            });

                        } catch (error: any) {
                            console.log('Pick/Upload error:', error);
                            Alert.alert('Error', error.message || 'Failed to process file.');
                        } finally {
                            setUploading(false);
                        }
                    }
                },
                { text: 'Cancel', style: 'cancel' }
            ]
        );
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
                    <Image
                        source={require('../../assets/icon.png')}
                        style={styles.headerLogo}
                    />
                    <Text style={styles.headerTitle}>AI Study Buddy</Text>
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
                        onPress={() => navigation.navigate('StatsTab')}
                    >
                        <View style={styles.statIconBg}>
                            <Feather name="layers" size={20} color="#5B50F6" />
                        </View>
                        <Text style={styles.statValue}>{quizStats.totalQuizzes}</Text>
                        <Text style={styles.statLabel}>Quizzes Taken</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.statCard}
                        onPress={() => navigation.navigate('StatsTab')}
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
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    logoRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerLogo: {
        width: 40,
        height: 40,
        borderRadius: 20,
        marginRight: 10,
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    avatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
        borderWidth: 2,
        borderColor: '#FFF',
    },
    avatarText: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#5B50F6',
    },
    heroCard: {
        borderRadius: 32,
        padding: 28,
        marginBottom: 24,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
        minHeight: 180,
        justifyContent: 'center',
    },
    heroGreeting: {
        color: 'rgba(255,255,255,0.85)',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 4,
        textTransform: 'uppercase',
        letterSpacing: 1.2,
    },
    heroWelcome: {
        color: '#FFF',
        fontSize: 34,
        fontWeight: 'bold',
        marginBottom: 12,
        letterSpacing: -0.5,
    },
    heroQuestion: {
        color: 'rgba(255,255,255,0.95)',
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
        padding: 24,
        borderRadius: 28,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.04,
        shadowRadius: 16,
        elevation: 4,
        alignItems: 'flex-start',
    },
    statIconBg: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: '#F0EFFF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    statValue: {
        color: '#1A1A1A',
        fontSize: 26,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    statLabel: {
        color: '#8F9BB3',
        fontSize: 13,
        fontWeight: '700',
    },
    transformCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 32,
        padding: 32,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        elevation: 6,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    transformIconContainer: {
        width: 72,
        height: 72,
        borderRadius: 24,
        backgroundColor: '#F4F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    transformTitle: {
        fontSize: 20,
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
        maxWidth: '80%',
    },
});
