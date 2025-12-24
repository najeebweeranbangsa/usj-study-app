import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, SafeAreaView, Image, Alert, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';

export default function HomeScreen() {
    const navigation = useNavigation<NativeStackNavigationProp<any>>();
    const { user } = useAuth();

    // Get first name or default to 'Student'
    const fullName = user?.user_metadata?.full_name || 'Student';
    const firstName = fullName.split(' ')[0];

    const [uploading, setUploading] = useState(false);

    const handlePickAndUpload = async () => {
        if (!user) return;

        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/pdf', 'text/plain'],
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
            const fileName = `${user.id}/${Date.now()}_${sanitizedFileName}`;

            // Upload to Supabase
            const { error } = await supabase.storage
                .from('notes')
                .upload(fileName, formData, {
                    contentType: file.mimeType ?? undefined,
                    upsert: false
                });

            if (error) throw error;

            Alert.alert(
                'Success',
                'Study material uploaded!',
                [
                    { text: 'Go to Library', onPress: () => navigation.navigate('Library') },
                    { text: 'Stay Here', style: 'cancel' }
                ]
            );

        } catch (error: any) {
            console.log('Upload error:', error);
            Alert.alert('Error', error.message || 'Failed to upload.');
        } finally {
            setUploading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent}>

                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.logoContainer}>
                        <View style={styles.logoIcon}>
                            <Image
                                source={{ uri: 'https://via.placeholder.com/40' }}
                                style={{ width: 24, height: 24, tintColor: 'white' }}
                            />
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

                {/* Hero Card */}
                <LinearGradient
                    colors={['#5B50F6', '#7165FA']}
                    style={styles.heroCard}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <Text style={styles.heroWelcome}>Welcome back, {firstName}!</Text>
                    <Text style={styles.heroQuestion}>Ready to learn?</Text>

                    <View style={styles.streakContainer}>
                        <LinearGradient
                            colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.1)']}
                            style={styles.streakBadge}
                        >
                            <Feather name="bar-chart-2" size={20} color="#FF9F43" />
                            <View style={styles.streakTextContainer}>
                                <Text style={styles.streakLabel}>STUDY STREAK</Text>
                                <Text style={styles.streakValue}>5 Days</Text>
                            </View>
                        </LinearGradient>
                    </View>
                </LinearGradient>

                {/* Stats Row */}
                <View style={styles.statsRow}>
                    <TouchableOpacity
                        style={styles.statCard}
                        onPress={() => navigation.navigate('Flashcards')}
                    >
                        <Text style={styles.statLabel}>CARDS REVIEWED</Text>
                        <Text style={styles.statValue}>142</Text>
                        <View style={styles.progressBarBg}>
                            <View style={[styles.progressBarFill, { width: '60%' }]} />
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.statCard}
                        onPress={() => navigation.navigate('Quiz')}
                    >
                        <Text style={styles.statLabel}>QUIZ SCORE</Text>
                        <Text style={styles.statValue}>88%</Text>
                        <Text style={styles.statGrowth}>↑ 2.4% this week</Text>
                    </TouchableOpacity>
                </View>

                {/* Transform Action */}
                {/* Transform Action */}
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
    container: {
        flex: 1,
        backgroundColor: '#F8F9FE',
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 100, // Space for bottom nav
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
        marginTop: 10,
    },
    logoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    logoIcon: {
        width: 32,
        height: 32,
        backgroundColor: '#5B50F6',
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1A1A1A',
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#E0E0E0',
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#555',
    },
    heroCard: {
        borderRadius: 24,
        padding: 24,
        marginBottom: 24,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
    },
    heroWelcome: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 16,
        marginBottom: 4,
    },
    heroQuestion: {
        color: '#FFF',
        fontSize: 28,
        fontWeight: 'bold',
        marginBottom: 20,
    },
    streakContainer: {
        alignSelf: 'flex-start',
    },
    streakBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    streakTextContainer: {
        marginLeft: 10,
    },
    streakLabel: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 10,
        fontWeight: 'bold',
        letterSpacing: 1,
    },
    streakValue: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 24,
    },
    statCard: {
        backgroundColor: '#FFF',
        width: '48%',
        padding: 16,
        borderRadius: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 3,
    },
    statLabel: {
        color: '#8F9BB3',
        fontSize: 11,
        fontWeight: 'bold',
        letterSpacing: 0.5,
        marginBottom: 8,
    },
    statValue: {
        color: '#1A1A1A',
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    progressBarBg: {
        height: 4,
        backgroundColor: '#F0F2F5',
        borderRadius: 2,
        marginTop: 4,
    },
    progressBarFill: {
        height: 4,
        backgroundColor: '#5B50F6',
        borderRadius: 2,
    },
    statGrowth: {
        color: '#2ECC71',
        fontSize: 12,
        fontWeight: 'bold',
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
        color: '#1A1A1A',
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    transformSubtitle: {
        color: '#8F9BB3',
        fontSize: 14,
        textAlign: 'center',
    },
    quickActions: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 20,
        gap: 10
    },
    quickActionBtn: {
        paddingVertical: 8,
        paddingHorizontal: 16,
        backgroundColor: '#eee',
        borderRadius: 20
    },
    quickActionText: {
        color: '#555',
        fontWeight: '600'
    },

});
