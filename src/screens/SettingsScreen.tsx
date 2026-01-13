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

    // Email Change Modal
    const [emailModalVisible, setEmailModalVisible] = useState(false);
    const [newEmail, setNewEmail] = useState(user?.email || '');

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

    async function handleChangeEmail() {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(newEmail)) {
            Alert.alert('Invalid Email', 'Please enter a valid email address.');
            return;
        }

        if (newEmail === user?.email) {
            setEmailModalVisible(false);
            return;
        }

        setLoading(true);
        const { error } = await supabase.auth.updateUser({ email: newEmail });

        if (error) {
            Alert.alert('Error', error.message);
        } else {
            Alert.alert('Check your inbox', 'Please check both your old and new email for confirmation links to complete the change.');
            setEmailModalVisible(false);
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
                <Text style={styles.headerTitle}>AI Study Buddy</Text>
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
                    <TouchableOpacity style={styles.actionRow} onPress={() => {
                        setNewEmail(user?.email || '');
                        setEmailModalVisible(true);
                    }}>
                        <Text style={styles.actionText}>Change Email</Text>
                        <Feather name="chevron-right" size={20} color="#ccc" />
                    </TouchableOpacity>

                    <View style={styles.divider} />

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

            {/* Change Email Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={emailModalVisible}
                onRequestClose={() => setEmailModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Change Email</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="New Email"
                            autoCapitalize="none"
                            keyboardType="email-address"
                            value={newEmail}
                            onChangeText={setNewEmail}
                        />
                        <View style={styles.modalButtons}>
                            <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setEmailModalVisible(false)}>
                                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalBtnSave} onPress={handleChangeEmail} disabled={loading}>
                                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalBtnTextSave}>Update</Text>}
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
                            <TouchableOpacity style={styles.modalBtnSave} onPress={handleChangePassword} disabled={loading}>
                                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalBtnTextSave}>Update</Text>}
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
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingVertical: 16,
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1A1A1A',
        letterSpacing: -0.5,
    },
    scrollContent: { padding: 24, paddingBottom: 40 },
    pageTitle: { fontSize: 32, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 8, letterSpacing: -0.5 },
    pageSubtitle: { fontSize: 15, color: '#8F9BB3', marginBottom: 28, fontWeight: '500' },
    card: {
        backgroundColor: '#FFF',
        borderRadius: 32,
        padding: 24,
        marginBottom: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.04,
        shadowRadius: 20,
        elevation: 4,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    avatarContainer: { alignSelf: 'center', marginBottom: 16, position: 'relative' },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#F4F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 4,
        borderColor: '#FFF',
    },
    avatarText: { fontSize: 36, fontWeight: 'bold', color: '#5B50F6' },
    avatarImage: { width: 100, height: 100, borderRadius: 50, borderWidth: 4, borderColor: '#FFF' },
    editBadge: { position: 'absolute', bottom: 4, right: 4, backgroundColor: '#5B50F6', width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: '#FFF', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
    userName: { fontSize: 22, fontWeight: 'bold', color: '#1A1A1A', textAlign: 'center', marginBottom: 4 },
    userEmail: { fontSize: 14, color: '#8F9BB3', textAlign: 'center', marginBottom: 20, fontWeight: '500' },
    editProfileBtn: {
        alignSelf: 'center',
        paddingVertical: 10,
        paddingHorizontal: 20,
        backgroundColor: '#F4F3FF',
        borderRadius: 14,
    },
    editProfileText: { color: '#5B50F6', fontWeight: 'bold', fontSize: 14, letterSpacing: 0.2 },
    sectionHeader: { fontSize: 13, fontWeight: 'bold', color: '#8F9BB3', marginBottom: 12, letterSpacing: 1, marginLeft: 8, textTransform: 'uppercase' },
    preferenceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
    prefTitle: { fontSize: 16, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 4 },
    prefSubtitle: { fontSize: 13, color: '#8F9BB3', fontWeight: '500' },
    divider: { height: 1, backgroundColor: '#F8F9FE', marginVertical: 12 },
    actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
    actionText: { fontSize: 16, color: '#1A1A1A', fontWeight: 'bold' },
    signOutBtn: { marginTop: 12, alignSelf: 'center', padding: 16 },
    signOutText: { color: '#FF3B30', fontWeight: 'bold', fontSize: 16, letterSpacing: 0.5 },
    modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
    modalContent: {
        width: '88%',
        backgroundColor: '#FFF',
        borderRadius: 32,
        padding: 32,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 20 },
        shadowOpacity: 0.1,
        shadowRadius: 30,
        elevation: 10,
    },
    modalTitle: { fontSize: 24, fontWeight: 'bold', color: '#1A1A1A', marginBottom: 24, letterSpacing: -0.5 },
    modalInput: {
        width: '100%',
        backgroundColor: '#F8F9FE',
        borderRadius: 16,
        padding: 16,
        marginBottom: 24,
        color: '#1A1A1A',
        fontSize: 16,
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    modalButtons: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
    modalBtnCancel: {
        flex: 1,
        paddingVertical: 16,
        alignItems: 'center',
        marginRight: 12,
        backgroundColor: '#F8F9FE',
        borderRadius: 16
    },
    modalBtnSave: {
        flex: 1,
        paddingVertical: 16,
        alignItems: 'center',
        backgroundColor: '#5B50F6',
        borderRadius: 16,
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    modalBtnTextCancel: { color: '#8F9BB3', fontWeight: 'bold', fontSize: 16 },
    modalBtnTextSave: { color: '#FFF', fontWeight: 'bold', fontSize: 16 },
    label: { alignSelf: 'flex-start', marginBottom: 8, color: '#1A1A1A', fontWeight: 'bold', fontSize: 14, marginLeft: 4 }
});
