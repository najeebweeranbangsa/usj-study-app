import React, { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { View, Text, StyleSheet, TouchableOpacity, Switch, TextInput, Alert, ScrollView, Modal, Image, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

import DateTimePicker from '@react-native-community/datetimepicker';

// Configure Notifications Handler (Only if on a device or effectively mocked)
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export default function SettingsScreen() {
    const { user } = useAuth();
    const navigation = useNavigation<NativeStackNavigationProp<any>>();

    const [fullName, setFullName] = useState(user?.user_metadata?.full_name || '');
    const [avatarUrl, setAvatarUrl] = useState(user?.user_metadata?.avatar_url || null);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);

    // Profile Edit Modal State which controls the unified "Edit Profile" flow
    const [profileModalVisible, setProfileModalVisible] = useState(false);
    const [tempName, setTempName] = useState(fullName);

    // Password Change Modal
    const [passwordModalVisible, setPasswordModalVisible] = useState(false);
    const [newPassword, setNewPassword] = useState('');

    // Preferences
    const [studyReminders, setStudyReminders] = useState(false);
    const [pushNotifications, setPushNotifications] = useState(true);

    // Reminder Time State
    const [reminderTime, setReminderTime] = useState(new Date(new Date().setHours(18, 0, 0, 0))); // Default 6 PM
    const [showTimePicker, setShowTimePicker] = useState(false);



    async function handleReminderToggle(value: boolean) {
        setStudyReminders(value);
        if (value) {
            await scheduleDailyReminder(reminderTime);
        } else {
            await cancelReminders();
        }
    }

    const onTimeChange = (event: any, selectedDate?: Date) => {
        setShowTimePicker(false);
        if (selectedDate) {
            setReminderTime(selectedDate);
            if (studyReminders) {
                // Reschedule if enabled
                scheduleDailyReminder(selectedDate);
            }
        }
    };

    async function scheduleDailyReminder(time: Date = reminderTime) {
        if (!Device.isDevice) {
            Alert.alert('Emulator', 'Push notifications only work on physical devices.');
            setStudyReminders(false);
            return;
        }

        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
        }
        if (finalStatus !== 'granted') {
            Alert.alert('Permission needed', 'Please enable notifications in settings to get reminders.');
            setStudyReminders(false);
            return;
        }

        // Required for Android
        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('study-reminders', {
                name: 'Study Reminders',
                importance: Notifications.AndroidImportance.HIGH,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#5B50F6',
            });
        }

        // Cancel old ones before scheduling new one
        await Notifications.cancelAllScheduledNotificationsAsync();

        try {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: "Time to Study! 📚",
                    body: "Keep your streak alive. 15 minutes a day makes a difference.",
                    sound: true,
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DAILY,
                    hour: time.getHours(),
                    minute: time.getMinutes(),
                },
            });

            const timeString = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            Alert.alert('Reminders On', `You will be notified daily at ${timeString}.`);
        } catch (error: any) {
            console.log("Scheduling error:", error);
            Alert.alert("Error", "Failed to schedule reminder.");
            setStudyReminders(false);
        }
    }

    async function cancelReminders() {
        if (Device.isDevice) {
            await Notifications.cancelAllScheduledNotificationsAsync();
        }
        Alert.alert('Reminders Off', 'Daily study reminders cancelled.');
    }

    async function pickImage() {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.5,
            });

            if (!result.canceled) {
                uploadAvatar(result.assets[0].uri);
            }
        } catch (error: any) {
            Alert.alert('Error picking image', error.message);
        }
    }

    async function uploadAvatar(uri: string) {
        try {
            setUploading(true);
            const response = await fetch(uri);
            const blob = await response.blob();
            const arrayBuffer = await new Response(blob).arrayBuffer();
            const fileExt = uri.split('.').pop();
            const fileName = `${user?.id}/${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, arrayBuffer, { contentType: `image/${fileExt}`, upsert: true });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(fileName);

            const { error: updateError } = await supabase.auth.updateUser({ data: { avatar_url: publicUrl } });
            if (updateError) throw updateError;

            setAvatarUrl(publicUrl);
        } catch (error: any) {
            Alert.alert('Upload Error', error.message);
        } finally {
            setUploading(false);
        }
    }

    async function saveProfileChanges() {
        if (!tempName.trim()) return;
        setLoading(true);
        const { error } = await supabase.auth.updateUser({
            data: { full_name: tempName }
        });

        if (error) Alert.alert('Error', error.message);
        else {
            setFullName(tempName);
            setProfileModalVisible(false);
            Alert.alert('Success', 'Profile updated successfully!');
        }
        setLoading(false);
    }

    async function handleChangePassword() {
        if (newPassword.length < 6) {
            Alert.alert('Error', 'Password must be at least 6 characters.');
            return;
        }
        setLoading(true);
        const { error } = await supabase.auth.updateUser({ password: newPassword });

        if (error) Alert.alert('Error', error.message);
        else {
            Alert.alert('Success', 'Password updated successfully!');
            setPasswordModalVisible(false);
            setNewPassword('');
        }
        setLoading(false);
    }

    async function handleSignOut() {
        await supabase.auth.signOut();
    }

    return (
        <SafeAreaView style={styles.container}>
            {/* ... Header ... */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Feather name="arrow-left" size={24} color="#333" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>StudyBuddy</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                <Text style={styles.pageTitle}>Settings</Text>
                <Text style={styles.pageSubtitle}>Manage your account and app preferences.</Text>

                {/* Profile Card Refactored */}
                <View style={styles.card}>
                    <View style={styles.avatarContainer}>
                        {avatarUrl ? (
                            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
                        ) : (
                            <View style={styles.avatar}>
                                <Text style={styles.avatarText}>{fullName ? fullName[0].toUpperCase() : 'U'}</Text>
                            </View>
                        )}
                    </View>

                    <Text style={styles.userName}>{fullName || 'User'}</Text>
                    <Text style={styles.userEmail}>{user?.email}</Text>

                    <TouchableOpacity style={styles.editProfileBtn} onPress={() => {
                        setTempName(fullName);
                        setProfileModalVisible(true);
                    }}>
                        <Text style={styles.editProfileText}>Edit Profile</Text>
                    </TouchableOpacity>
                </View>

                {/* Reminders Section */}
                <Text style={styles.sectionHeader}>PREFERENCES</Text>
                <View style={styles.card}>
                    <View style={styles.preferenceRow}>
                        <View>
                            <Text style={styles.prefTitle}>Study Reminders</Text>
                            <TouchableOpacity onPress={() => setShowTimePicker(true)}>
                                <Text style={styles.prefSubtitle}>
                                    Daily at <Text style={{ color: '#5B50F6', fontWeight: 'bold' }}>
                                        {reminderTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </Text>
                                </Text>
                            </TouchableOpacity>
                        </View>
                        <Switch
                            value={studyReminders}
                            onValueChange={handleReminderToggle}
                            trackColor={{ false: '#767577', true: '#5B50F6' }}
                            thumbColor={'#fff'}
                        />
                    </View>

                    {showTimePicker && (
                        <DateTimePicker
                            value={reminderTime}
                            mode="time"
                            display="default"
                            onChange={onTimeChange}
                        />
                    )}

                    <View style={styles.divider} />

                    <View style={styles.preferenceRow}>
                        <View>
                            <Text style={styles.prefTitle}>Push Notifications</Text>
                            <Text style={styles.prefSubtitle}>Weekly progress reports and tips</Text>
                        </View>
                        <Switch
                            value={pushNotifications}
                            onValueChange={setPushNotifications}
                            trackColor={{ false: '#767577', true: '#5B50F6' }}
                            thumbColor={'#fff'}
                        />
                    </View>
                </View>

                {/* Account Section */}
                <Text style={styles.sectionHeader}>ACCOUNT</Text>
                <View style={styles.card}>
                    <TouchableOpacity style={styles.actionRow} onPress={() => setPasswordModalVisible(true)}>
                        <Text style={styles.actionText}>Change Password</Text>
                        <Feather name="chevron-right" size={20} color="#ccc" />
                    </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
                    <Text style={styles.signOutText}>Sign Out</Text>
                </TouchableOpacity>
            </ScrollView>

            {/* Edit Profile Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={profileModalVisible}
                onRequestClose={() => setProfileModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Edit Profile</Text>

                        <View style={styles.avatarContainer}>
                            {uploading ? (
                                <ActivityIndicator color="#5B50F6" />
                            ) : avatarUrl ? (
                                <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
                            ) : (
                                <View style={styles.avatar}>
                                    <Text style={styles.avatarText}>{tempName ? tempName[0].toUpperCase() : 'U'}</Text>
                                </View>
                            )}
                            <TouchableOpacity style={styles.editBadge} onPress={pickImage}>
                                <Feather name="camera" size={14} color="#FFF" />
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.label}>Full Name</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="Full Name"
                            value={tempName}
                            onChangeText={setTempName}
                        />

                        <View style={styles.modalButtons}>
                            <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setProfileModalVisible(false)}>
                                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalBtnSave} onPress={saveProfileChanges}>
                                <Text style={styles.modalBtnTextSave}>Save Changes</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Change Password Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={passwordModalVisible}
                onRequestClose={() => setPasswordModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Change Password</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="New Password"
                            secureTextEntry
                            value={newPassword}
                            onChangeText={setNewPassword}
                        />
                        <View style={styles.modalButtons}>
                            <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setPasswordModalVisible(false)}>
                                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalBtnSave} onPress={handleChangePassword}>
                                <Text style={styles.modalBtnTextSave}>Update</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FE' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10 },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
    scrollContent: { padding: 20 },
    pageTitle: { fontSize: 28, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 5 },
    pageSubtitle: { fontSize: 14, color: '#8F9BB3', marginBottom: 20 },
    card: { backgroundColor: '#FFF', borderRadius: 20, padding: 20, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
    avatarContainer: { alignSelf: 'center', marginBottom: 15, position: 'relative' },
    avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#E0E0E0', justifyContent: 'center', alignItems: 'center' },
    avatarText: { fontSize: 32, fontWeight: 'bold', color: '#888' },
    avatarImage: { width: 80, height: 80, borderRadius: 40 },
    editBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#5B50F6', width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#FFF' },
    userName: { fontSize: 20, fontWeight: 'bold', color: '#1A1A1A', textAlign: 'center', marginBottom: 5 },
    userEmail: { fontSize: 14, color: '#8F9BB3', textAlign: 'center', marginBottom: 15 },
    editProfileBtn: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16 },
    editProfileText: { color: '#5B50F6', fontWeight: 'bold', fontSize: 14, letterSpacing: 0.5 },
    sectionHeader: { fontSize: 12, fontWeight: 'bold', color: '#8F9BB3', marginBottom: 10, letterSpacing: 1, marginLeft: 10 },
    preferenceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
    prefTitle: { fontSize: 16, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 2 },
    prefSubtitle: { fontSize: 12, color: '#8F9BB3' },
    divider: { height: 1, backgroundColor: '#F0F2F5', marginVertical: 5 },
    actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
    actionText: { fontSize: 16, color: '#1A1A1A', fontWeight: '500' },
    signOutBtn: { marginTop: 10, alignSelf: 'center', padding: 15 },
    signOutText: { color: '#FF3B30', fontWeight: 'bold', fontSize: 16 },
    modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
    modalContent: { width: '80%', backgroundColor: '#FFF', borderRadius: 20, padding: 20, alignItems: 'center' },
    modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 20 },
    modalInput: { width: '100%', borderWidth: 1, borderColor: '#DDD', borderRadius: 10, padding: 15, marginBottom: 20 },
    modalButtons: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
    modalBtnCancel: { flex: 1, padding: 15, alignItems: 'center', marginRight: 10, backgroundColor: '#F0F2F5', borderRadius: 10 },
    modalBtnSave: { flex: 1, padding: 15, alignItems: 'center', backgroundColor: '#5B50F6', borderRadius: 10 },
    modalBtnTextCancel: { color: '#888', fontWeight: 'bold' },
    modalBtnTextSave: { color: '#FFF', fontWeight: 'bold' },
    label: { alignSelf: 'flex-start', marginBottom: 5, color: '#666', fontWeight: '600', marginLeft: 5 }
});
