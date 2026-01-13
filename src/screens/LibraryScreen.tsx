import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, RefreshControl, Linking, ActivityIndicator, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface FileItem {
    name: string;
    id: string; // Using name as ID for storage
    created_at: string;
    metadata?: any;
    isSummarized?: boolean;
}

export default function LibraryScreen() {
    const [files, setFiles] = useState<FileItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const { user } = useAuth();
    const navigation = useNavigation<NativeStackNavigationProp<any>>();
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

            Alert.alert('Success', 'File uploaded successfully!');
            fetchFiles(); // Refresh list immediately

        } catch (error: any) {
            console.log('Upload error:', error);
            Alert.alert('Error', error.message || 'Failed to upload.');
        } finally {
            setUploading(false);
        }
    };

    const fetchFiles = async () => {
        if (!user) return;
        try {
            // List all files in the user's folder
            const { data, error } = await supabase.storage
                .from('notes')
                .list(`${user.id}`, {
                    limit: 100,
                    offset: 0,
                    sortBy: { column: 'created_at', order: 'desc' },
                });

            if (error) {
                console.error('Error fetching files:', error);
                Alert.alert('Error', 'Could not load library files.');
                return;
            }

            if (data) {
                // Check local storage for summary status
                const filesWithStatus = await Promise.all(
                    data.map(async (file) => {
                        const summaryKey = `summary_${file.name}`;
                        const summary = await AsyncStorage.getItem(summaryKey);
                        return {
                            name: file.name,
                            id: file.id,
                            created_at: file.created_at,
                            metadata: file.metadata,
                            isSummarized: !!summary
                        };
                    })
                );
                setFiles(filesWithStatus);
            }
        } catch (error) {
            console.error('Unexpected error:', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // Reload when screen comes into focus
    useFocusEffect(
        useCallback(() => {
            fetchFiles();
        }, [])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchFiles();
    };

    const handleDelete = async (fileName: string) => {
        Alert.alert(
            'Delete File',
            'Are you sure you want to delete this file?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        if (!user) return;
                        try {
                            const { error } = await supabase.storage
                                .from('notes')
                                .remove([`${user.id}/${fileName}`]);

                            if (error) throw error;

                            // Also remove cached summary
                            await AsyncStorage.removeItem(`summary_${fileName}`);

                            // Remove from local state
                            setFiles(prev => prev.filter(f => f.name !== fileName));
                            Alert.alert('Success', 'File deleted.');
                        } catch (error: any) {
                            Alert.alert('Error', error.message);
                        }
                    }
                }
            ]
        );
    };

    const handleOpen = async (fileName: string) => {
        if (!user) return;
        try {
            const { data } = supabase.storage
                .from('notes')
                .getPublicUrl(`${user.id}/${fileName}`);

            if (data?.publicUrl) {
                Linking.openURL(data.publicUrl);
            }
        } catch (error) {
            Alert.alert('Error', 'Could not open file link.');
        }
    };

    const downloadAndNavigate = async (item: FileItem, screen: string) => {
        if (!user) return;
        try {
            const { data } = supabase.storage
                .from('notes')
                .getPublicUrl(`${user.id}/${item.name}`);

            if (data?.publicUrl) {
                navigation.navigate(screen, {
                    fileUrl: data.publicUrl,
                    fileName: item.name
                });
            }
        } catch (error) {
            Alert.alert('Error', 'Could not generate file URL.');
        }
    };

    const [searchQuery, setSearchQuery] = useState('');

    const filteredFiles = files.filter(file =>
        file.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const cleanFileName = (name: string) => {
        if (!name) return '';
        const parts = name.split('_');
        if (parts.length > 1 && parts[0].length >= 10 && /^\d+$/.test(parts[0])) {
            return parts.slice(1).join('_');
        }
        return name;
    };

    const renderItem = ({ item }: { item: FileItem }) => {
        const displayName = cleanFileName(item.name);
        const date = new Date(item.created_at).toLocaleDateString();

        return (
            <View style={styles.fileCard}>
                <View style={styles.fileHeader}>
                    <View style={styles.fileInfo}>
                        <View style={styles.iconContainer}>
                            <Feather name="file-text" size={24} color="#5B50F6" />
                        </View>
                        <View style={styles.textContainer}>
                            <Text style={styles.fileName} numberOfLines={1}>{displayName}</Text>
                            <View style={styles.metaRow}>
                                <Text style={styles.fileDate}>{date}</Text>
                                {item.isSummarized && (
                                    <View style={styles.summaryBadge}>
                                        <Feather name="zap" size={10} color="#5B50F6" />
                                        <Text style={styles.summaryBadgeText}>Analyzed</Text>
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>

                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.name)}>
                        <Feather name="trash-2" size={18} color="#FF3B30" />
                    </TouchableOpacity>
                </View>

                <View style={styles.divider} />

                <View style={styles.actionRow}>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpen(item.name)}>
                        <Feather name="eye" size={14} color="#5B50F6" />
                        <Text style={styles.actionText}>VIEW PDF</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => downloadAndNavigate(item, 'Summary')}>
                        <Feather name="align-left" size={14} color="#5B50F6" />
                        <Text style={styles.actionText}>Summary</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => downloadAndNavigate(item, 'Quiz')}>
                        <Feather name="help-circle" size={14} color="#5B50F6" />
                        <Text style={styles.actionText}>Quiz</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => downloadAndNavigate(item, 'Flashcards')}>
                        <Feather name="layers" size={14} color="#5B50F6" />
                        <Text style={styles.actionText}>Cards</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>My Library</Text>
                {uploading ? (
                    <ActivityIndicator size="small" color="#5B50F6" />
                ) : (
                    <TouchableOpacity style={styles.addBtn} onPress={handlePickAndUpload}>
                        <Feather name="plus" size={20} color="#FFF" />
                    </TouchableOpacity>
                )}
            </View>

            <View style={styles.searchContainer}>
                <View style={styles.searchInputWrapper}>
                    <Feather name="search" size={18} color="#8F9BB3" style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search documents..."
                        placeholderTextColor="#A5B0C1"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                </View>
            </View>

            <FlatList
                data={filteredFiles}
                renderItem={renderItem}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.emptyContainer}>
                            <View style={styles.emptyIconBg}>
                                <Feather name="folder" size={40} color="#D0D7DE" />
                            </View>
                            <Text style={styles.emptyText}>No documents found</Text>
                            <TouchableOpacity style={styles.uploadBtn} onPress={handlePickAndUpload} disabled={uploading}>
                                <Text style={styles.uploadBtnText}>Upload First Note</Text>
                            </TouchableOpacity>
                        </View>
                    ) : null
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FE' },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingVertical: 16,
    },
    headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#1A1A1A', letterSpacing: -0.5 },
    addBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: '#5B50F6',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#5B50F6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    searchContainer: {
        paddingHorizontal: 20,
        marginBottom: 10,
    },
    searchInputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 24, // Pill shaped
        paddingHorizontal: 16,
        paddingVertical: 14,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.04,
        shadowRadius: 12,
        elevation: 3,
        borderWidth: 1,
        borderColor: '#F0F3FF',
    },
    searchIcon: { marginRight: 10 },
    searchInput: { flex: 1, fontSize: 15, color: '#1A1A1A' },
    listContent: { padding: 20, paddingBottom: 40 },
    fileCard: {
        backgroundColor: '#FFF',
        borderRadius: 28,
        padding: 20,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.06,
        shadowRadius: 24,
        elevation: 8,
        borderWidth: 1,
        borderColor: '#F2F5FF',
    },
    fileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    fileInfo: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconContainer: {
        width: 52,
        height: 52,
        backgroundColor: '#F8F9FF',
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
        borderWidth: 1,
        borderColor: '#EEF2FF',
    },
    textContainer: { flex: 1 },
    fileName: {
        fontSize: 17,
        fontWeight: '700',
        color: '#1A1A2E',
        marginBottom: 4,
        letterSpacing: -0.2,
    },
    fileDate: {
        fontSize: 13,
        color: '#94A3B8',
        fontWeight: '600'
    },
    deleteBtn: {
        width: 40,
        height: 40,
        backgroundColor: '#FFF1F1',
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    divider: {
        height: 1,
        backgroundColor: '#F1F5F9',
        marginVertical: 4,
    },
    actionRow: {
        flexDirection: 'row',
        marginTop: 16,
        gap: 8,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        backgroundColor: '#F1F4FF',
        borderRadius: 14,
    },
    actionText: {
        marginLeft: 6,
        fontSize: 12,
        fontWeight: '800',
        color: '#5B50F6',
        letterSpacing: 0.3,
    },
    emptyContainer: { alignItems: 'center', marginTop: 80, paddingHorizontal: 40 },
    emptyIconBg: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#F0F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    emptyText: { fontSize: 18, color: '#8F9BB3', fontWeight: '600', marginBottom: 24, textAlign: 'center' },
    uploadBtn: { backgroundColor: '#5B50F6', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16 },
    uploadBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    summaryBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 12,
        marginLeft: 8,
    },
    summaryBadgeText: {
        fontSize: 11,
        color: '#10B981',
        fontWeight: '800',
        marginLeft: 4,
        textTransform: 'uppercase',
    },
});
