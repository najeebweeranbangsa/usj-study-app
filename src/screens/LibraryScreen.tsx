import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, RefreshControl, Linking, ActivityIndicator } from 'react-native';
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

    const renderItem = ({ item }: { item: FileItem }) => {
        // Parse nice name removing timestamp prefix if possible
        const displayName = item.name.includes('_') ? item.name.substring(item.name.indexOf('_') + 1) : item.name;
        const date = new Date(item.created_at).toLocaleDateString();

        return (
            <View style={styles.fileCard}>
                <View style={styles.fileHeader}>
                    {/* Changed from TouchableOpacity to View to disable click-to-open */}
                    <View style={styles.fileInfo}>
                        <View style={styles.iconContainer}>
                            <Feather name="file-text" size={24} color="#5B50F6" />
                        </View>
                        <View style={styles.textContainer}>
                            <Text style={styles.fileName} numberOfLines={1}>{displayName}</Text>
                            <View style={styles.metaRow}>
                                <Text style={styles.fileDate}>Uploaded: {date}</Text>
                                {item.isSummarized && (
                                    <View style={styles.summaryBadge}>
                                        <Feather name="check-circle" size={10} color="#2ECC71" />
                                        <Text style={styles.summaryBadgeText}>Summarized</Text>
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>

                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.name)}>
                        <Feather name="trash-2" size={20} color="#FF3B30" />
                    </TouchableOpacity>
                </View>

                <View style={styles.divider} />

                <View style={styles.actionRow}>
                    {/* New Open Button */}
                    <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpen(item.name)}>
                        <Feather name="eye" size={16} color="#5B50F6" />
                        <Text style={styles.actionText}>Open</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionBtn} onPress={() => downloadAndNavigate(item, 'Summary')}>
                        <Feather name="align-left" size={16} color="#5B50F6" />
                        <Text style={styles.actionText}>Summary</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionBtn} onPress={() => downloadAndNavigate(item, 'Quiz')}>
                        <Feather name="help-circle" size={16} color="#5B50F6" />
                        <Text style={styles.actionText}>Quiz</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionBtn} onPress={() => downloadAndNavigate(item, 'Flashcards')}>
                        <Feather name="layers" size={16} color="#5B50F6" />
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
                    <TouchableOpacity onPress={handlePickAndUpload}>
                        <Feather name="plus-circle" size={24} color="#5B50F6" />
                    </TouchableOpacity>
                )}
            </View>

            <FlatList
                data={files}
                renderItem={renderItem}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.emptyContainer}>
                            <Feather name="folder" size={48} color="#ccc" />
                            <Text style={styles.emptyText}>No files uploaded yet.</Text>
                            <TouchableOpacity style={styles.uploadBtn} onPress={handlePickAndUpload} disabled={uploading}>
                                <Text style={styles.uploadBtnText}>{uploading ? 'Uploading...' : 'Upload a PDF'}</Text>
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
        paddingHorizontal: 20,
        paddingVertical: 15,
        backgroundColor: '#FFF',
        borderBottomWidth: 1,
        borderBottomColor: '#F0F2F5',
    },
    headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#1A1A1A' },
    listContent: { padding: 20 },
    fileCard: {
        backgroundColor: '#FFF',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
    },
    fileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    fileInfo: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconContainer: {
        width: 40,
        height: 40,
        backgroundColor: '#F4F3FF',
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    textContainer: { flex: 1 },
    fileName: { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 4 },
    fileDate: { fontSize: 12, color: '#888' },
    deleteBtn: { padding: 8 },
    divider: { height: 1, backgroundColor: '#F0F2F5', marginVertical: 12 },
    actionRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
    },
    actionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        paddingHorizontal: 12,
        backgroundColor: '#F8F9FE',
        borderRadius: 8,
    },
    actionText: {
        marginLeft: 6,
        fontSize: 12,
        fontWeight: '600',
        color: '#5B50F6',
    },
    emptyContainer: { alignItems: 'center', marginTop: 100 },
    emptyText: { marginTop: 10, fontSize: 16, color: '#888', marginBottom: 20 },
    uploadBtn: { backgroundColor: '#5B50F6', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
    uploadBtnText: { color: '#FFF', fontWeight: 'bold' },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    summaryBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#E8F5E9',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 8,
        marginLeft: 8,
    },
    summaryBadgeText: {
        fontSize: 10,
        color: '#2ECC71',
        fontWeight: 'bold',
        marginLeft: 4,
    },
});
